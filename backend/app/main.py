from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database.db import init_db
from app.routes.chat import router as chat_router
from app.routes.health import router as health_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        initialized = init_db()
        if not initialized:
            logger.warning("DATABASE_URL is not configured; chat history endpoints will return 503.")
    except Exception:
        logger.exception("Failed to initialize database tables on startup.")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="ReaLiQ AI — Your AI Real Estate Assistant API",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    app.include_router(health_router)
    app.include_router(chat_router)

    @app.exception_handler(SQLAlchemyError)
    async def handle_database_error(_request: Request, exc: SQLAlchemyError) -> JSONResponse:
        logger.warning("Database error: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": "Database is currently unreachable. Verify DATABASE_URL and network/DNS connectivity."
            },
        )

    return app


app = create_app()
