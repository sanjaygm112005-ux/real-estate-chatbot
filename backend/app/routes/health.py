from typing import Union

from fastapi import APIRouter

from app.config import get_settings
from app.database.db import check_db_health

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check() -> dict[str, Union[str, bool]]:
    settings = get_settings()
    db_status = check_db_health()
    overall = "ok" if db_status == "connected" and settings.is_gemini_configured else "degraded"
    return {
        "status": overall,
        "service": "indian-real-estate-chatbot",
        "database": db_status,
        "gemini_configured": settings.is_gemini_configured,
        "model": settings.gemini_model,
    }
