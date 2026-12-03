from collections.abc import Generator

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.db import Base, _resolve_hostaddr_if_needed, get_db
from app.main import app
from app.prompts.system_prompt import build_system_instruction
from app.services.gemini_service import generate_real_estate_reply
from app.services.knowledge_service import RetrievedDocument


@pytest.fixture()
def client(monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "indian-real-estate-chatbot"
    assert "database" in body
    assert body["gemini_configured"] is True


def test_chat_lifecycle_and_context(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    recorded_histories: list[list[tuple[str, str]]] = []
    recorded_states: list[str] = []

    def fake_reply(user_message: str, history=(), state=None) -> str:
        recorded_histories.append([(turn.role, turn.content) for turn in history])
        recorded_states.append(state or "")
        return f"RERA guidance for: {user_message}"

    monkeypatch.setattr("app.routes.chat.generate_real_estate_reply", fake_reply)

    # 1. Create a new conversation
    resp1 = client.post("/api/chat", json={"message": "What is RERA?"})
    assert resp1.status_code == 200
    data1 = resp1.json()
    conv_id = data1["conversation_id"]
    assert data1["title"] == "What is RERA?"
    assert data1["user_message"]["content"] == "What is RERA?"
    assert data1["assistant_message"]["content"] == "RERA guidance for: What is RERA?"
    assert recorded_histories[0] == []

    # 2. Follow-up question receives prior conversation context
    resp2 = client.post(
        "/api/chat",
        json={"message": "How do I check a project in Karnataka?", "conversation_id": conv_id},
    )
    assert resp2.status_code == 200
    assert recorded_histories[1] == [
        ("user", "What is RERA?"),
        ("assistant", "RERA guidance for: What is RERA?"),
    ]

    # 3. History list and detail
    hist_resp = client.get("/api/chat/history")
    assert hist_resp.status_code == 200
    history_list = hist_resp.json()
    assert len(history_list) == 1
    assert history_list[0]["id"] == conv_id
    assert history_list[0]["message_count"] == 4

    detail_resp = client.get(f"/api/chat/history/{conv_id}")
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["messages"]) == 4

    # 4. Delete conversation
    del_resp = client.delete(f"/api/chat/history/{conv_id}")
    assert del_resp.status_code == 200
    assert del_resp.json() == {"status": "deleted", "id": conv_id}

    assert client.get(f"/api/chat/history/{conv_id}").status_code == 404


def test_chat_validation_and_missing_conversation(client: TestClient) -> None:
    empty_resp = client.post("/api/chat", json={"message": "   "})
    assert empty_resp.status_code == 422

    missing_resp = client.post(
        "/api/chat",
        json={"message": "What is stamp duty?", "conversation_id": "nonexistent-id"},
    )
    assert missing_resp.status_code == 404


def test_system_prompt_rag_hook() -> None:
    doc = RetrievedDocument(
        source_title="RERA Act 2016",
        excerpt="Section 3 mandates prior registration.",
        source_url="indiacode.nic.in",
    )
    prompt = build_system_instruction(f"[{doc.source_title} ({doc.source_url})]\n{doc.excerpt}")
    assert "Verified Reference Context" in prompt
    assert "RERA Act 2016" in prompt


def test_gemini_service_builds_context_and_calls_sdk(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict = {}

    class FakeModels:
        def generate_content(self, *, model: str, contents, config):
            captured["model"] = model
            captured["contents"] = contents
            captured["config"] = config

            class FakeResponse:
                text = "Carpet area excludes external walls and balconies."

            return FakeResponse()

    class FakeClient:
        def __init__(self, *, api_key: str) -> None:
            captured["api_key"] = api_key
            self.models = FakeModels()

    monkeypatch.setenv("GEMINI_API_KEY", "test-secret-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setattr("app.services.gemini_service.genai.Client", FakeClient)

    class Turn:
        def __init__(self, role: str, content: str) -> None:
            self.role = role
            self.content = content

    reply = generate_real_estate_reply(
        "What about balconies?",
        history=[Turn("user", "What is carpet area?"), Turn("assistant", "Usable area inside walls.")],
    )

    assert reply == "Carpet area excludes external walls and balconies."
    assert captured["api_key"] == "test-secret-key"
    assert captured["model"] == "gemini-3.5-flash-lite"
    assert [c.role for c in captured["contents"]] == ["user", "model", "user"]
    assert "ReaLiQ AI" in captured["config"].system_instruction


def test_doh_fallback_only_runs_on_dns_error(monkeypatch: pytest.MonkeyPatch) -> None:
    import socket

    monkeypatch.setattr(socket, "getaddrinfo", lambda *_args, **_kwargs: [(2, 1, 6, "", ("1.2.3.4", 5432))])
    assert _resolve_hostaddr_if_needed("postgresql+psycopg://u:p@example.neon.tech/db") == {}

    def raise_gai(*_args, **_kwargs):
        raise socket.gaierror("DNS failed")

    class FakeResp:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self) -> bytes:
            return b'{"Answer": [{"type": 1, "data": "77.112.129.102"}]}'

    monkeypatch.setattr(socket, "getaddrinfo", raise_gai)
    monkeypatch.setattr("urllib.request.urlopen", lambda *_args, **_kwargs: FakeResp())
    assert _resolve_hostaddr_if_needed("postgresql+psycopg://u:p@example.neon.tech/db") == {
        "hostaddr": "77.112.129.102"
    }


def test_knowledge_retriever_and_state_context() -> None:
    from app.services.knowledge_service import knowledge_retriever

    docs = knowledge_retriever.retrieve("How to check RERA registration?", state="Karnataka")
    assert len(docs) > 0
    assert any("Karnataka" in d.source_title for d in docs)

    instruction = build_system_instruction(
        knowledge_retriever.format_context("stamp duty", state="Maharashtra"),
        state="Maharashtra",
    )
    assert "Maharashtra" in instruction
    assert "Verified Reference Context" in instruction


def test_clear_all_conversations(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.routes.chat.generate_real_estate_reply",
        lambda user_message, history=(), state=None: f"Reply: {user_message}",
    )

    client.post("/api/chat", json={"message": "What is RERA?", "state": "Karnataka"})
    client.post("/api/chat", json={"message": "What is EC?"})
    assert len(client.get("/api/chat/history").json()) == 2

    clear_resp = client.delete("/api/chat/history")
    assert clear_resp.status_code == 200
    assert clear_resp.json() == {"status": "cleared"}
    assert client.get("/api/chat/history").json() == []
