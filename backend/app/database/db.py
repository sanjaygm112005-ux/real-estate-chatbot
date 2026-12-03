from collections.abc import Generator
import json
import logging
import socket
from typing import Optional
from urllib.parse import urlparse
import urllib.request

from fastapi import HTTPException, status
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


_engine: Optional[Engine] = None
_SessionLocal: Optional[sessionmaker[Session]] = None
_tables_initialized = False


def _resolve_hostaddr_if_needed(database_url: str) -> dict[str, str]:
    """Fallback to DNS-over-HTTPS when the local system resolver cannot resolve Neon hosts."""
    parsed = urlparse(database_url)
    hostname = parsed.hostname
    if not hostname:
        return {}

    port = parsed.port or 5432
    try:
        socket.getaddrinfo(hostname, port)
        return {}
    except socket.gaierror:
        pass

    try:
        req = urllib.request.Request(
            f"https://dns.google/resolve?name={hostname}&type=A",
            headers={"Accept": "application/dns-json"},
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            payload = json.loads(resp.read())
        ips = [ans["data"] for ans in payload.get("Answer", []) if ans.get("type") == 1]
        if ips:
            logger.info("Resolved database host %s via DoH fallback.", hostname)
            return {"hostaddr": ips[0]}
    except Exception:
        logger.warning("DoH fallback lookup failed for host %s.", hostname)

    return {}


def get_engine() -> Optional[Engine]:
    """Lazily initialize and cache the SQLAlchemy engine when DATABASE_URL is configured."""
    global _engine, _SessionLocal
    if _engine is not None:
        return _engine

    settings = get_settings()
    if not settings.is_database_configured:
        return None

    connect_args = _resolve_hostaddr_if_needed(settings.database_url)
    _engine = create_engine(
        settings.database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
        pool_recycle=300,
    )
    _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
    return _engine


def init_db() -> bool:
    """Create database tables if the database is configured. Returns True on success."""
    global _tables_initialized
    engine = get_engine()
    if engine is None:
        return False

    from app.database import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _tables_initialized = True
    return True


def check_db_health() -> str:
    """Return 'connected', 'unconfigured', or 'error' for /api/health."""
    engine = get_engine()
    if engine is None:
        return "unconfigured"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except Exception:
        return "error"


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency providing a scoped SQLAlchemy session."""
    engine = get_engine()
    if engine is None or _SessionLocal is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is not configured. Set DATABASE_URL in backend/.env.",
        )

    if not _tables_initialized:
        init_db()

    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()
