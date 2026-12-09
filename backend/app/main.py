"""ŞarjAI FastAPI uygulama giriş noktası."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.hub import LiveSimulationHub
from app.api.models_routes import models_router
from app.api.routes import api_router
from app.api.ws import ws_router
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import SecurityHeadersMiddleware
from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator


def create_app(settings: Settings | None = None) -> FastAPI:
    """Yapılandırılmış FastAPI uygulamasını oluşturur."""
    resolved = settings or Settings()
    application = FastAPI(
        title="ŞarjAI API",
        version="0.4.0",
        docs_url="/api/docs" if resolved.demo_mode else None,
        redoc_url=None,
    )
    application.state.settings = resolved
    application.state.hub = LiveSimulationHub(resolved)
    application.state.rate_limiter = SlidingWindowRateLimiter(
        max_requests=resolved.rate_limit_per_min
    )
    application.state.range_estimator = RangeEstimator()
    application.state.charging_estimator = ChargingCurveEstimator()
    application.state.occupancy_estimator = OccupancyEstimator()
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved.allowed_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    application.include_router(api_router)
    application.include_router(models_router)
    application.include_router(ws_router)
    return application


app = create_app()
