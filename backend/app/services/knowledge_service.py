from dataclasses import dataclass
import json
import logging
from pathlib import Path
import re
from typing import Optional

logger = logging.getLogger(__name__)

_TOKEN_RE = re.compile(r"[a-z0-9]+")
_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "can",
        "do",
        "for",
        "from",
        "how",
        "i",
        "in",
        "india",
        "is",
        "it",
        "me",
        "my",
        "of",
        "on",
        "or",
        "the",
        "to",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "with",
    }
)

DEFAULT_DOCS_DIR = Path(__file__).resolve().parent.parent / "knowledge_docs"


@dataclass(frozen=True)
class RetrievedDocument:
    source_title: str
    excerpt: str
    source_url: str = ""
    state: str = "All India"
    tags: tuple[str, ...] = ()


def _tokenize(text: str) -> set[str]:
    return {t for t in _TOKEN_RE.findall(text.lower()) if t not in _STOPWORDS and len(t) > 1}


class KnowledgeRetriever:
    """Retrieves verified Indian real estate excerpts for RAG context injection.

    Loads structured official reference sources from `backend/app/knowledge_docs/`
    (plus any custom `.txt` / `.md` government documents placed in that folder).
    A pgvector store in Neon PostgreSQL can also be swapped into `retrieve()`
    without changing route or Gemini service contracts.
    """

    def __init__(self, docs_dir: Path = DEFAULT_DOCS_DIR) -> None:
        self._docs_dir = docs_dir
        self._documents: list[RetrievedDocument] = []
        self.reload()

    def reload(self) -> None:
        loaded: list[RetrievedDocument] = []
        if not self._docs_dir.exists():
            self._documents = loaded
            return

        for json_file in sorted(self._docs_dir.glob("*.json")):
            try:
                raw_items = json.loads(json_file.read_text(encoding="utf-8"))
                for item in raw_items:
                    loaded.append(
                        RetrievedDocument(
                            source_title=str(item.get("source_title", json_file.stem)),
                            excerpt=str(item.get("excerpt", "")).strip(),
                            source_url=str(item.get("source_url", "")).strip(),
                            state=str(item.get("state", "All India")).strip() or "All India",
                            tags=tuple(str(t).lower() for t in item.get("tags", [])),
                        )
                    )
            except Exception:
                logger.warning("Skipping invalid knowledge JSON file: %s", json_file.name)

        for text_file in sorted(
            list(self._docs_dir.glob("*.txt")) + list(self._docs_dir.glob("*.md"))
        ):
            try:
                content = text_file.read_text(encoding="utf-8").strip()
                if not content:
                    continue
                for idx, chunk in enumerate(content.split("\n\n"), start=1):
                    cleaned = chunk.strip()
                    if len(cleaned) >= 40:
                        loaded.append(
                            RetrievedDocument(
                                source_title=f"{text_file.stem} (Section {idx})",
                                excerpt=cleaned,
                            )
                        )
            except Exception:
                logger.warning("Skipping unreadable knowledge text file: %s", text_file.name)

        self._documents = loaded

    def add_document(self, doc: RetrievedDocument) -> None:
        self._documents.append(doc)

    def retrieve(
        self,
        query: str,
        limit: int = 3,
        state: Optional[str] = None,
    ) -> list[RetrievedDocument]:
        if not self._documents or limit <= 0:
            return []

        query_lower = query.lower()
        query_tokens = _tokenize(query)
        normalized_state = (state or "").strip().lower()
        if normalized_state in {"", "all", "all india"}:
            normalized_state = ""

        scored: list[tuple[float, RetrievedDocument]] = []
        for doc in self._documents:
            doc_tokens = _tokenize(f"{doc.source_title} {doc.excerpt} {' '.join(doc.tags)}")
            overlap = len(query_tokens & doc_tokens)
            tag_phrase_bonus = sum(1.5 for tag in doc.tags if tag in query_lower)
            state_bonus = 0.0
            if normalized_state:
                doc_state = doc.state.lower()
                if doc_state == normalized_state:
                    state_bonus = 3.0
                elif doc_state == "all india":
                    state_bonus = 0.3

            score = overlap + tag_phrase_bonus + state_bonus
            if score > 0 and (overlap > 0 or tag_phrase_bonus > 0 or (normalized_state and doc.state.lower() == normalized_state)):
                scored.append((score, doc))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [doc for _, doc in scored[:limit]]

    def format_context(
        self,
        query: str,
        limit: int = 3,
        state: Optional[str] = None,
    ) -> str:
        docs = self.retrieve(query, limit=limit, state=state)
        if not docs:
            return ""
        sections = []
        for doc in docs:
            header = f"[{doc.source_title}]"
            if doc.source_url:
                header = f"[{doc.source_title} ({doc.source_url})]"
            sections.append(f"{header}\n{doc.excerpt}")
        return "\n\n".join(sections)


knowledge_retriever = KnowledgeRetriever()
