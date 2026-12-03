from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, desc, select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.database.db import get_db
from app.database.models import Conversation, Message
from app.services.gemini_service import generate_real_estate_reply

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = Field(default=None, max_length=36)
    state: Optional[str] = Field(default=None, max_length=60)

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class MessageOut(BaseModel):
    id: str
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatResponse(BaseModel):
    conversation_id: str
    title: str
    user_message: MessageOut
    assistant_message: MessageOut


class ConversationSummary(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int
    last_message: Optional[str] = None


class ConversationDetail(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: list[MessageOut]


def _build_title(message: str) -> str:
    single_line = " ".join(message.split())
    if len(single_line) <= 60:
        return single_line
    return single_line[:57].rstrip() + "..."


@router.post("", response_model=ChatResponse)
def send_chat_message(
    payload: ChatRequest,
    db: Session = Depends(get_db),
) -> ChatResponse:
    settings = get_settings()
    conversation: Optional[Conversation] = None
    prior_messages: list[Message] = []

    if payload.conversation_id:
        conversation = db.get(Conversation, payload.conversation_id)
        if conversation is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
        stmt = (
            select(Message)
            .where(Message.conversation_id == conversation.id)
            .order_by(Message.created_at.desc())
            .limit(settings.max_history_messages)
        )
        prior_messages = list(reversed(db.scalars(stmt).all()))

    reply_text = generate_real_estate_reply(
        user_message=payload.message,
        history=prior_messages,
        state=payload.state,
    )

    now = datetime.now(timezone.utc)
    if conversation is None:
        conversation = Conversation(
            title=_build_title(payload.message),
            created_at=now,
            updated_at=now,
        )
        db.add(conversation)
        db.flush()
    else:
        conversation.updated_at = now

    user_msg = Message(
        conversation_id=conversation.id,
        role="user",
        content=payload.message,
        created_at=now,
    )
    assistant_msg = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=reply_text,
        created_at=datetime.now(timezone.utc),
    )
    db.add_all([user_msg, assistant_msg])
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    db.refresh(conversation)

    return ChatResponse(
        conversation_id=conversation.id,
        title=conversation.title,
        user_message=MessageOut.model_validate(user_msg),
        assistant_message=MessageOut.model_validate(assistant_msg),
    )


@router.get("/history", response_model=list[ConversationSummary])
def list_chat_history(db: Session = Depends(get_db)) -> list[ConversationSummary]:
    conversations = db.scalars(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .order_by(desc(Conversation.updated_at))
        .limit(50)
    ).all()

    summaries: list[ConversationSummary] = []
    for conv in conversations:
        messages = conv.messages
        last_preview = messages[-1].content[:100] if messages else None
        summaries.append(
            ConversationSummary(
                id=conv.id,
                title=conv.title,
                created_at=conv.created_at,
                updated_at=conv.updated_at,
                message_count=len(messages),
                last_message=last_preview,
            )
        )
    return summaries


@router.get("/history/{conversation_id}", response_model=ConversationDetail)
def get_conversation_detail(
    conversation_id: str,
    db: Session = Depends(get_db),
) -> ConversationDetail:
    conversation = db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.id == conversation_id)
    )
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    return ConversationDetail(
        id=conversation.id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=[MessageOut.model_validate(msg) for msg in conversation.messages],
    )


@router.delete("/history", status_code=status.HTTP_200_OK)
def clear_all_conversations(db: Session = Depends(get_db)) -> dict[str, str]:
    db.execute(delete(Message))
    db.execute(delete(Conversation))
    db.commit()
    return {"status": "cleared"}


@router.delete("/history/{conversation_id}", status_code=status.HTTP_200_OK)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    conversation = db.get(Conversation, conversation_id)
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    db.delete(conversation)
    db.commit()
    return {"status": "deleted", "id": conversation_id}
