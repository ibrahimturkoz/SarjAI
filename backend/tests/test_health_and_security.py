"""Sağlık ucu, güvenlik başlıkları ve CORS allowlist testleri."""

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app


def test_health_endpoint_and_security_headers() -> None:
    settings = Settings(demo_mode=True, allowed_origins="http://localhost:5173")
    client = TestClient(create_app(settings))

    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["demo_mode"] is True
    assert isinstance(payload["phase"], str)

    assert "default-src 'self'" in response.headers["Content-Security-Policy"]
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert response.headers["X-Frame-Options"] == "DENY"


def test_cors_allowlist_rejects_wildcard_and_unlisted_origins() -> None:
    with pytest.raises(ValidationError):
        Settings(allowed_origins="*")

    with pytest.raises(ValidationError):
        Settings(allowed_origins="http://localhost:5173, *")

    settings = Settings(allowed_origins="http://localhost:5173")
    client = TestClient(create_app(settings))

    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert blocked.headers.get("access-control-allow-origin") is None
