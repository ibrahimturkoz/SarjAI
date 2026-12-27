"""ŞarjAI FastAPI uygulama giriş noktası."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agent import ChargingDecisionAgent
from app.api.agent_routes import agent_router
from app.api.audit_routes import audit_router
from app.api.demo_routes import demo_router
from app.api.hub import LiveSimulationHub
from app.api.models_routes import models_router
from app.api.routes import api_router
from app.api.routing_routes import routing_router
from app.api.telemetry_routes import telemetry_router
from app.api.ws import ws_router
from app.core.audit import AuditLogStore
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import SecurityHeadersMiddleware
from app.models import ChargingCurveEstimator, OccupancyEstimator, RangeEstimator
from app.routing import CorridorRoutePlanner


def _attach_services(application: FastAPI, resolved: Settings) -> None:
    application.state.settings = resolved
    application.state.hub = LiveSimulationHub(resolved)
    application.state.audit_store = AuditLogStore(resolved.audit_db_path)
    application.state.rate_limiter = SlidingWindowRateLimiter(
        max_requests=resolved.rate_limit_per_min
    )
    range_est = RangeEstimator()
    charging_est = ChargingCurveEstimator()
    occupancy_est = OccupancyEstimator()
    planner = CorridorRoutePlanner(
        range_estimator=range_est,
        charging_estimator=charging_est,
        occupancy_estimator=occupancy_est,
    )
    application.state.range_estimator = range_est
    application.state.charging_estimator = charging_est
    application.state.occupancy_estimator = occupancy_est
    application.state.route_planner = planner
    application.state.decision_agent = ChargingDecisionAgent(
        settings=resolved,
        range_estimator=range_est,
        charging_estimator=charging_est,
        occupancy_estimator=occupancy_est,
        route_planner=planner,
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    """Yapılandırılmış FastAPI uygulamasını oluşturur."""
    resolved = settings or Settings()
    application = FastAPI(
        title="ŞarjAI API",
        version="1.0.0",
        docs_url="/api/docs" if resolved.demo_mode else None,
        redoc_url=None,
    )
    _attach_services(application, resolved)
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved.allowed_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    for router in (
        api_router,
        models_router,
        routing_router,
        agent_router,
        telemetry_router,
        audit_router,
        demo_router,
        ws_router,
    ):
        application.include_router(router)
    return application


app = create_app()
