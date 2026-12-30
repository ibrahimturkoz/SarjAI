"""Herkese açık yayın modu: oturum yalıtımı, sınırlar ve statik arayüz testleri."""

import asyncio
import sqlite3
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.api.hub import LiveSimulationHub
from app.api.sessions import IDLE_TTL_SECONDS, SESSION_COOKIE, SessionManager, rotate_full_log
from app.core.bounded_audit import BoundedAuditStore
from app.core.config import Settings
from app.main import create_app

ORIGIN = "https://sarjai.onrender.com"


def _settings(**extra: object) -> Settings:
    base: dict[str, object] = {
        "public_mode": True,
        "demo_mode": True,
        "llm_enabled": False,
        "allowed_origins": "http://localhost:5173",
        "render_external_url": ORIGIN,
        "rate_limit_per_min": 30,
    }
    return Settings.model_validate({**base, **extra})


def _visitor(app: FastAPI) -> TestClient:
    client = TestClient(app, base_url=ORIGIN)
    assert client.get("/api/state").status_code == 200
    return client


def _ws_headers(client: TestClient) -> dict[str, str]:
    return {"Origin": ORIGIN, "Cookie": f"{SESSION_COOKIE}={client.cookies[SESSION_COOKIE]}"}


def test_visitors_have_isolated_simulation_and_history() -> None:
    app = create_app(_settings())
    alice, bob = _visitor(app), _visitor(app)
    assert alice.post("/api/simulation/control", json={"action": "pause"}).status_code == 200
    res = alice.post("/api/agent/recommend", json={"vehicle_id": "veh-1"})
    assert res.status_code == 200

    assert alice.get("/api/simulation/control").json()["paused"] is True
    assert bob.get("/api/simulation/control").json()["paused"] is False
    assert alice.get("/api/audit/events").json()["total"] == 1
    assert bob.get("/api/audit/events").json()["total"] == 0


def test_session_cookie_is_signed_and_protected() -> None:
    app = create_app(_settings())
    client = TestClient(app, base_url=ORIGIN)
    assert "set-cookie" not in client.get("/api/health").headers
    assert client.get("/api/docs").status_code == 404
    cookie = client.get("/api/state", headers={"Cookie": f"{SESSION_COOKIE}={'a' * 64}"})
    header = cookie.headers["set-cookie"]
    assert "HttpOnly" in header and "Secure" in header and "SameSite=lax" in header
    assert len(app.state.sessions) == 1


def test_sessions_are_bounded_and_expire() -> None:
    manager = SessionManager(_settings(max_sessions=2))
    first = manager.resolve("a", "1.1.1.1", now=0.0)
    manager.resolve("b", "1.1.1.1", now=10.0)
    manager.resolve("c", "1.1.1.1", now=20.0)
    assert len(manager) == 2
    assert manager.resolve("a", "1.1.1.1", now=30.0 + IDLE_TTL_SECONDS) is not first
    assert len(manager) == 1


def test_audit_log_is_capped_and_rotated() -> None:
    store = BoundedAuditStore(max_events=2)
    store.record_simulation_reset(tick=0, seed=1)
    store.record_simulation_reset(tick=0, seed=1)
    with pytest.raises(sqlite3.Error):
        store.record_simulation_reset(tick=0, seed=1)

    session = SessionManager(_settings()).resolve("a", "1.1.1.1")
    assert session is not None
    session.store = store
    rotate_full_log(session)
    assert session.store.list_events()[1] == 0


def test_managed_websocket_ticks_once_and_rejects_commands(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(LiveSimulationHub, "TICK_SECONDS", 0.05)
    app = create_app(_settings())
    with TestClient(app, base_url=ORIGIN) as client:
        client.get("/api/state")
        headers = _ws_headers(client)
        with (
            client.websocket_connect("/ws/live", headers=headers) as ws1,
            client.websocket_connect("/ws/live", headers=headers) as ws2,
        ):
            assert ws1.receive_json()["type"] == "snapshot"
            assert ws2.receive_json()["type"] == "snapshot"
            start = ws2.receive_json()["tick"]
            assert ws2.receive_json()["tick"] == start + 1
            ws1.send_json({"action": "pause"})
            msg = ws1.receive_json()
            while msg["type"] == "delta":
                msg = ws1.receive_json()
            assert msg["type"] == "error"
        assert client.get("/api/simulation/control").json()["paused"] is False
        with (
            pytest.raises(WebSocketDisconnect),
            client.websocket_connect(
                "/ws/live", headers={"Origin": ORIGIN, "Cookie": f"{SESSION_COOKIE}=x"}
            ),
        ):
            pass


def test_finished_simulation_restarts(monkeypatch: pytest.MonkeyPatch) -> None:
    hub = LiveSimulationHub(_settings())
    sent: list[dict[str, object]] = []

    async def capture(payload: dict[str, object]) -> None:
        sent.append(payload)

    monkeypatch.setattr(hub, "_broadcast_payload", capture)
    hub.step_and_diff(dt_seconds=100_000.0)
    for _ in range(hub.RESTART_DELAY_TICKS):
        asyncio.run(hub.advance())
    assert sent[-1]["type"] == "snapshot" and sent[-1]["auto_restarted"] is True
    assert hub.tick == 0


def test_rate_limit_uses_trusted_proxy_header() -> None:
    app = create_app(_settings(rate_limit_per_min=1, client_ip_header="cf-connecting-ip"))
    client = _visitor(app)

    def pause(ip: str) -> int:
        res = client.post(
            "/api/simulation/control",
            json={"action": "pause"},
            headers={"CF-Connecting-IP": ip},
        )
        return int(res.status_code)

    assert [pause("203.0.113.1"), pause("203.0.113.1"), pause("203.0.113.2")] == [200, 429, 200]
    assert client.post("/api/routing/plan", content=b"x" * 70_000).status_code == 413


def test_static_site_is_served_with_session_and_map_csp(tmp_path: Path) -> None:
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<html>ŞarjAI</html>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("1", encoding="utf-8")
    client = TestClient(create_app(_settings(static_dir=str(tmp_path))), base_url=ORIGIN)

    page = client.get("/")
    assert page.status_code == 200 and SESSION_COOKIE in page.cookies
    assert "https://tile.openstreetmap.org" in page.headers["Content-Security-Policy"]
    assert "immutable" in client.get("/assets/app.js").headers["Cache-Control"]
    assert client.get("/api/unknown").status_code == 404
