"""Faz 4 koridor grafı, 3 strateji ayrışması, %5 SoC emniyeti ve p95 hız testleri."""

import time

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app
from app.routing import (
    CORRIDOR_SEGMENTS,
    TOTAL_CORRIDOR_KM,
    CorridorRoutePlanner,
    oriented_segments,
    project_to_corridor,
)
from app.schemas.routing import RoutePlanRequest, RoutingStrategy
from app.simulator.presets import build_stations
from app.simulator.rng import SimulationRng


def test_corridor_graph_bolu_slope_and_projection() -> None:
    assert CORRIDOR_SEGMENTS[0].start_km == 0.0
    assert CORRIDOR_SEGMENTS[-1].end_km == TOTAL_CORRIDOR_KM
    bolu = next(seg for seg in CORRIDOR_SEGMENTS if "Bolu Dağı" in seg.name)
    assert bolu.slope_pct >= 5.0

    rev = oriented_segments(reverse=True)
    assert rev[0].start_km == 0.0
    assert rev[-1].end_km == TOTAL_CORRIDOR_KM
    rev_bolu = next(seg for seg in rev if "Bolu Dağı" in seg.name)
    assert rev_bolu.slope_pct < 0.0

    ist_proj = project_to_corridor(41.00, 29.05)
    ank_proj = project_to_corridor(39.9208, 32.8541)
    assert ist_proj.corridor_km < 2.0
    assert ank_proj.corridor_km > 443.0
    assert ist_proj.detour_km < 2.0


def test_three_strategies_diverge_and_preserve_5pct_soc_floor() -> None:
    stations = build_stations(SimulationRng(42), count=50)
    planner = CorridorRoutePlanner()
    plans = {}
    for strategy in ("fastest", "economical", "safe"):
        req = RoutePlanRequest(
            origin_lat=41.00,
            origin_lon=29.05,
            destination_lat=39.9208,
            destination_lon=32.8541,
            battery_soc=42.0,
            battery_capacity_kwh=88.5,
            strategy=strategy,
        )
        res = planner.plan(req, stations)
        assert res.reachable is True
        assert res.min_corridor_soc_pct >= 5.0
        assert res.arrival_soc_pct >= 5.0
        assert 0.55 <= res.confidence <= 0.96
        assert len(res.stops) >= 1
        assert all(seg.entry_soc_pct >= 5.0 and seg.exit_soc_pct >= 5.0 for seg in res.segments)
        assert all(stop.arrival_soc_pct >= 5.0 for stop in res.stops)
        plans[strategy] = res

    assert plans["fastest"].total_time_minutes <= plans["economical"].total_time_minutes
    assert plans["fastest"].total_time_minutes <= plans["safe"].total_time_minutes
    assert plans["economical"].total_charging_cost_tl <= plans["fastest"].total_charging_cost_tl
    assert plans["economical"].total_charging_cost_tl <= plans["safe"].total_charging_cost_tl
    assert plans["safe"].min_corridor_soc_pct >= plans["economical"].min_corridor_soc_pct
    assert plans["safe"].arrival_soc_pct > plans["economical"].arrival_soc_pct

    signatures = {
        tuple((s.station_id, round(s.exit_soc_pct)) for s in plans[k].stops)
        for k in ("fastest", "economical", "safe")
    }
    assert len(signatures) >= 2


def test_unreachable_low_battery_and_request_validation() -> None:
    with pytest.raises(ValidationError):
        RoutePlanRequest(strategy="fastest")

    stations = build_stations(SimulationRng(42), count=50)
    planner = CorridorRoutePlanner()
    below_floor = planner.plan(
        RoutePlanRequest(origin_lat=41.00, origin_lon=29.05, battery_soc=3.5),
        stations,
    )
    assert below_floor.reachable is False
    assert below_floor.warning is not None

    no_stations = planner.plan(
        RoutePlanRequest(origin_lat=41.00, origin_lon=29.05, battery_soc=18.0),
        [],
    )
    assert no_stations.reachable is False
    assert no_stations.warning is not None


def test_routing_api_endpoint_vehicle_lookup_and_reverse_corridor() -> None:
    client = TestClient(create_app(Settings(demo_mode=True)))

    ok_res = client.post(
        "/api/routing/plan",
        json={"vehicle_id": "veh-1", "strategy": "safe"},
    )
    assert ok_res.status_code == 200
    body = ok_res.json()
    assert body["strategy"] == "safe"
    assert body["reachable"] is True
    assert body["min_corridor_soc_pct"] >= 5.0
    assert body["waypoints"][0]["kind"] == "origin"
    assert body["waypoints"][-1]["kind"] == "destination"

    rev_res = client.post(
        "/api/routing/plan",
        json={
            "origin_lat": 39.9208,
            "origin_lon": 32.8541,
            "destination_lat": 41.00,
            "destination_lon": 29.05,
            "battery_soc": 48.0,
            "strategy": "economical",
        },
    )
    assert rev_res.status_code == 200
    assert rev_res.json()["reachable"] is True

    missing_res = client.post("/api/routing/plan", json={"vehicle_id": "veh-unknown"})
    assert missing_res.status_code == 404


def test_routing_p95_under_30ms_across_50_stations() -> None:
    stations = build_stations(SimulationRng(99), count=50)
    planner = CorridorRoutePlanner()
    strategies: tuple[RoutingStrategy, ...] = ("fastest", "economical", "safe")
    latencies_ms: list[float] = []

    for idx in range(60):
        req = RoutePlanRequest(
            origin_lat=41.00,
            origin_lon=29.05,
            destination_lat=39.9208,
            destination_lon=32.8541,
            battery_soc=32.0 + (idx % 20) * 2.0,
            strategy=strategies[idx % 3],
        )
        t0 = time.perf_counter()
        plan = planner.plan(req, stations)
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        assert plan.reachable is True

    latencies_ms.sort()
    p95_ms = latencies_ms[int(len(latencies_ms) * 0.95) - 1]
    assert p95_ms < 30.0
