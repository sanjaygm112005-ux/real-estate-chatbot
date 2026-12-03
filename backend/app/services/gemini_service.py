from collections.abc import Sequence
import logging
from typing import Optional, Protocol

from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.config import get_settings
from app.prompts.system_prompt import build_system_instruction
from app.services.knowledge_service import knowledge_retriever

logger = logging.getLogger(__name__)


class ChatTurn(Protocol):
    role: str
    content: str


def _to_gemini_role(role: str) -> str:
    return "model" if role == "assistant" else "user"


def generate_real_estate_reply(
    user_message: str,
    history: Sequence[ChatTurn] = (),
    state: Optional[str] = None,
) -> str:
    """Generate a response using the official Google Gemini Python SDK (`google-genai`)."""
    settings = get_settings()
    if not settings.is_gemini_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env.",
        )

    retrieved_context = knowledge_retriever.format_context(user_message, state=state)
    system_instruction = build_system_instruction(retrieved_context, state=state or "")

    contents: list[types.Content] = [
        types.Content(
            role=_to_gemini_role(turn.role),
            parts=[types.Part.from_text(text=turn.content)],
        )
        for turn in history
    ]
    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=user_message)],
        )
    )

    try:
        client = genai.Client(api_key=settings.gemini_api_key)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.3,
                max_output_tokens=2048,
            ),
        )
    except genai_errors.APIError as exc:
        logger.warning("Gemini API returned an error: status=%s", getattr(exc, "code", "unknown"))
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service is temporarily unavailable. Please try again in a moment.",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected error communicating with Gemini API")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate a response from the AI service.",
        ) from exc

    text = (response.text or "").strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service returned an empty response. Please rephrase your question.",
        )
    return text
