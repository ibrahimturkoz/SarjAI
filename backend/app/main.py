"""ŞarjAI FastAPI uygulama giriş noktası."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import api_router
from app.core.config import Settings
from app.core.security import SecurityHeadersMiddleware


def create_app(settings: Settings | None = None) -> FastAPI:
    """Yapılandırılmış FastAPI uygulamasını oluşturur."""
    resolved = settings or Settings()
    application = FastAPI(
        title="ŞarjAI API",
        version="0.1.0",
        docs_url="/api/docs" if resolved.demo_mode else None,
        redoc_url=None,
    )
    application.state.settings = resolved
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved.allowed_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    application.include_router(api_router)
    return application


app = create_app()
