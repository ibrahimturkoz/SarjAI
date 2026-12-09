"""Temel API yönlendiricisi (Faz 0 sağlık kontrolü)."""

from fastapi import APIRouter, Request

from app.core.config import Settings
from app.schemas.common import HealthResponse

api_router = APIRouter(prefix="/api", tags=["system"])


@api_router.get("/health", response_model=HealthResponse)
async def get_health(request: Request) -> HealthResponse:
    """Servis çalışma durumunu ve aktif faz bilgisini döndürür."""
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        phase="0-foundation",
        demo_mode=settings.demo_mode,
    )
