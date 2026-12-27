"""Faz 9 uçtan uca 3 rehberli demo, güvenlik sertleştirmesi, yedeklilik ve yük testleri."""

import time
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.agent.llm_adapter import LlmClientProtocol, LlmTurnResult
from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.main import create_app
from app.schemas.agent import AgentRecommendRequest
from app.schemas.common import OperationalStatus
from app.schemas.demo import GuidedDemoPresetId, GuidedDemoRunResponse
from app.schemas.models import RangeRequest
from app.schemas.routing import RoutePlanRequest


class _FailingOfflineLlmClient(LlmClientProtocol):
    """Ağ kesintisi / zaman aşımı simüle eden LLM istemcisi."""

    async def complete(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, object]],
        max_tokens: int,
    ) -> LlmTurnResult:
        del messages, tools, max_tokens
        msg = "Network unreachable in offline demo mode"
        raise httpx.ConnectError(msg)


@pytest.mark.parametrize(
    "preset_id",
    [
        "normal_cruise",
        "bolu_critical_battery",
        "target_station_fault_replan",
    ],
)
def test_three_guided_demo_scenarios_run_end_to_end_offline(
    preset_id: GuidedDemoPresetId,
) -> None:
    client = TestClient(create_app(Settings(demo_mode=True, llm_enabled=False, sim_seed=42)))

    presets_res = client.get("/api/demo/presets")
    assert presets_res.status_code == 200
    assert len(presets_res.json()) == 3

    t0 = time.perf_counter()
    run_res = client.post("/api/demo/run", json={"preset_id": preset_id, "seed": 42})
    elapsed_sec = time.perf_counter() - t0
    assert run_res.status_code == 200
    assert elapsed_sec < 5.0  # RULES.md §2: anomali → yeni öneri ≤ 5 sn

    parsed = GuidedDemoRunResponse.model_validate(run_res.json())
    assert parsed.preset_id == preset_id
    assert len(parsed.initial_recommendation.scored_candidates) >= 3
    assert parsed.telemetry_profile.taper_knee_soc_pct == 80.0
    assert len(parsed.recent_audit_events) >= 1

    if preset_id == "normal_cruise":
        assert parsed.replan_result is None
        assert parsed.strategy == "fastest"
    elif preset_id == "bolu_critical_battery":
        assert parsed.replan_result is not None
        assert parsed.strategy == "safe"
        assert "critical_battery" in parsed.replan_result.trigger.triggered_reasons
        assert parsed.replan_result.trigger.battery_drop_pct > 20.0
    else:
        assert parsed.replan_result is not None
        assert parsed.replan_result.trigger.primary_reason == "station_fault"
        assert parsed.replan_result.comparison is not None
        assert parsed.replan_result.comparison.station_changed is True


def test_security_hardening_headers_demo_guard_rate_limit_and_input_validation() -> None:
    prod_app = create_app(Settings(demo_mode=False, rate_limit_per_min=3, sim_seed=42))
    prod_client = TestClient(prod_app)

    health = prod_client.get("/api/health")
    assert health.status_code == 200
    csp = health.headers["Content-Security-Policy"]
    assert "default-src 'self'" in csp
    assert "frame-ancestors 'none'" in csp
    assert "object-src 'none'" in csp
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert "geolocation=()" in health.headers["Permissions-Policy"]

    # DEMO_MODE=false iken rehberli demo ve senaryo tetikleme kapatılır, docs gizlenir.
    assert prod_client.get("/api/docs").status_code == 404
    assert prod_client.get("/api/demo/presets").json() == []
    assert (
        prod_client.post("/api/demo/run", json={"preset_id": "normal_cruise"}).status_code
        == 403
    )
    assert (
        prod_client.post(
            "/api/scenarios/trigger",
            json={"id": "sc-1", "scenario_type": "normal"},
        ).status_code
        == 403
    )

    # Path/Query injection girişimleri sıkı regex doğrulamasıyla 422 olarak reddedilir.
    bad_telemetry = prod_client.get("/api/telemetry/profile/veh-1;DROP_TABLE")
    assert bad_telemetry.status_code == 422
    bad_audit = prod_client.get("/api/audit/events?vehicle_id=../etc/passwd")
    assert bad_audit.status_code == 422

    # Bellek sınırlı rate limiter dakika sınırını ve maksimum anahtar kotasını korur.
    demo_client = TestClient(
        create_app(Settings(demo_mode=True, rate_limit_per_min=2, sim_seed=42))
    )
    assert (
        demo_client.post("/api/demo/run", json={"preset_id": "normal_cruise"}).status_code
        == 200
    )
    assert (
        demo_client.post("/api/demo/run", json={"preset_id": "normal_cruise"}).status_code
        == 200
    )
    assert (
        demo_client.post("/api/demo/run", json={"preset_id": "normal_cruise"}).status_code
        == 429
    )

    bounded = SlidingWindowRateLimiter(max_requests=5, max_tracked_keys=32)
    for idx in range(100):
        assert bounded.allow(f"ip-{idx}", now=100.0) is True


def test_graceful_degradation_when_audit_db_closed_llm_down_or_stations_faulted() -> None:
    app = create_app(
        Settings(
            demo_mode=True,
            llm_enabled=True,
            llm_api_key="sk-TestOfflineFallbackKey123456",
            sim_seed=42,
        )
    )
    # LLM istemcisini ağ hatası fırlatan istemciyle değiştir ve SQLite bağlantısını kapat.
    app.state.decision_agent._llm_adapter._client = _FailingOfflineLlmClient()
    app.state.audit_store.close()

    client = TestClient(app)

    # SQLite kapalı ve LLM çökmüş olsa bile ajan kural tabanlı fallback ile 200 döner.
    rec_res = client.post(
        "/api/agent/recommend",
        json={"vehicle_id": "veh-1", "strategy": "fastest", "event_type": "manual_replan"},
    )
    assert rec_res.status_code == 200
    assert rec_res.json()["recommendation"]["is_fallback"] is True

    demo_res = client.post(
        "/api/demo/run", json={"preset_id": "target_station_fault_replan", "seed": 42}
    )
    assert demo_res.status_code == 200
    assert demo_res.json()["recent_audit_events"] == []

    # Denetim uçları iç hata sızdırmadan boş liste / geçerli boş rapor döner.
    audit_res = client.get("/api/audit/events")
    assert audit_res.status_code == 200
    assert audit_res.json()["events"] == []
    export_res = client.get("/api/audit/export?format=md")
    assert export_res.status_code == 200
    assert "# ŞarjAI Sefer Karar ve Anomali Denetim Raporu" in export_res.text

    # İstasyonların tamamı arızalandığında 500 yerine kontrollü 422 döner.
    snap = app.state.hub.snapshot_message()
    all_faulted = [
        st.model_copy(
            update={
                "status": OperationalStatus.FAULTED,
                "connectors": [
                    c.model_copy(update={"status": OperationalStatus.FAULTED})
                    for c in st.connectors
                ],
            }
        )
        for st in snap.stations
    ]
    with pytest.raises(ValueError, match="en az 3"):
        import asyncio

        asyncio.run(
            app.state.decision_agent.recommend(
                AgentRecommendRequest(vehicle_id="veh-1"),
                vehicle=snap.vehicles[0],
                stations=all_faulted,
            )
        )


def test_concurrent_http_performance_budgets_and_multi_websocket_broadcast() -> None:
    app = create_app(
        Settings(
            demo_mode=True,
            rate_limit_per_min=600,
            allowed_origins="http://localhost:5173",
            sim_seed=42,
        )
    )
    client = TestClient(app)

    # Önbellek ısıtması ve RULES.md §2 p95 bütçe kontrolü:
    # Model p95 < 50 ms, Rota p95 < 30 ms, HTTP API p95 ≤ 200 ms
    range_req = RangeRequest(
        battery_soc=64.0,
        battery_capacity_kwh=75.0,
        speed_kmh=105.0,
        slope_pct=2.5,
        ambient_temp_c=12.0,
        weather_condition="rain",
    )
    snap = app.state.hub.snapshot_message()
    route_req = RoutePlanRequest(vehicle_id="veh-1", strategy="fastest")
    app.state.range_estimator.predict(range_req)
    app.state.route_planner.plan(route_req, stations=snap.stations, vehicle=snap.vehicles[0])

    model_latencies: list[float] = []
    route_latencies: list[float] = []
    api_latencies: list[float] = []
    for _ in range(20):
        t_m = time.perf_counter()
        app.state.range_estimator.predict(range_req)
        model_latencies.append((time.perf_counter() - t_m) * 1000.0)

        t_r = time.perf_counter()
        app.state.route_planner.plan(
            route_req, stations=snap.stations, vehicle=snap.vehicles[0]
        )
        route_latencies.append((time.perf_counter() - t_r) * 1000.0)

        t_api = time.perf_counter()
        r_res = client.post(
            "/api/routing/plan", json={"vehicle_id": "veh-1", "strategy": "fastest"}
        )
        api_latencies.append((time.perf_counter() - t_api) * 1000.0)
        assert r_res.status_code == 200

    model_p95 = sorted(model_latencies)[int(len(model_latencies) * 0.95) - 1]
    route_p95 = sorted(route_latencies)[int(len(route_latencies) * 0.95) - 1]
    api_p95 = sorted(api_latencies)[int(len(api_latencies) * 0.95) - 1]
    assert model_p95 < 50.0
    assert route_p95 < 30.0
    assert api_p95 <= 200.0

    # Eşzamanlı 16 HTTP isteği altında hata oranı %0
    def _hit_recommend(idx: int) -> int:
        veh_id = f"veh-{(idx % 5) + 1}"
        res = client.post(
            "/api/agent/recommend",
            json={"vehicle_id": veh_id, "strategy": "economical"},
        )
        return res.status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        codes = list(pool.map(_hit_recommend, range(16)))
    assert all(code == 200 for code in codes)

    # Çoklu eşzamanlı WebSocket bağlantısı ve yetkisiz origin reddi
    ws_headers = {"Origin": "http://localhost:5173"}
    with (
        client.websocket_connect("/ws/live", headers=ws_headers) as ws1,
        client.websocket_connect("/ws/live", headers=ws_headers) as ws2,
        client.websocket_connect("/ws/live", headers=ws_headers) as ws3,
    ):
        assert ws1.receive_json()["type"] == "snapshot"
        assert ws2.receive_json()["type"] == "snapshot"
        assert ws3.receive_json()["type"] == "snapshot"
        assert app.state.hub.client_count == 3

        trig = client.post(
            "/api/scenarios/trigger",
            json={
                "id": "sc-ws-fanout",
                "scenario_type": "critical_battery",
                "target_vehicle_id": "veh-1",
                "battery_drop_to_soc": 15.0,
            },
        )
        assert trig.status_code == 200
        for ws_conn in (ws1, ws2, ws3):
            msg = ws_conn.receive_json()
            assert msg["type"] == "delta"
            assert msg["vehicles"][0]["battery_soc"] == 15.0

    assert app.state.hub.client_count == 0

    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect("/ws/live", headers={"Origin": "https://attacker.invalid"}),
    ):
        pass
