"""Faz 9 tek-tık 3 rehberli demo senaryosu HTTP API uçları."""

from fastapi import APIRouter, HTTPException, Request, status

from app.api.demo_runner import GUIDED_DEMO_PRESETS, execute_guided_demo
from app.api.sessions import session_hub, session_store
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.schemas.demo import (
    GuidedDemoPresetInfo,
    GuidedDemoRunRequest,
    GuidedDemoRunResponse,
)

demo_router = APIRouter(prefix="/api/demo", tags=["demo"])


def _guard_demo_access(request: Request) -> None:
    settings: Settings = request.app.state.settings
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Rehberli demo senaryoları yalnızca DEMO_MODE=true iken aktiftir.",
        )
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = request.client.host if request.client else "unknown"
    if not limiter.allow(f"guided-demo:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Dakika başına rehberli demo çalıştırma sınırına ulaşıldı.",
        )


@demo_router.get("/presets", response_model=list[GuidedDemoPresetInfo])
async def list_guided_demo_presets(request: Request) -> list[GuidedDemoPresetInfo]:
    """3 tek-tık rehberli demo senaryosunun meta verilerini listeler."""
    settings: Settings = request.app.state.settings
    if not settings.demo_mode:
        return []
    return list(GUIDED_DEMO_PRESETS)


@demo_router.post("/run", response_model=GuidedDemoRunResponse)
async def run_guided_demo_endpoint(
    payload: GuidedDemoRunRequest,
    request: Request,
) -> GuidedDemoRunResponse:
    """Seçilen tek-tık rehberli demo senaryosunu uçtan uca çalıştırır."""
    _guard_demo_access(request)
    return await execute_guided_demo(
        payload=payload,
        hub=session_hub(request),
        agent=request.app.state.decision_agent,
        planner=request.app.state.route_planner,
        charging_est=request.app.state.charging_estimator,
        store=session_store(request),
    )
