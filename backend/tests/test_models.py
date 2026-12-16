"""Faz 3 menzil (v1/v2), CC-CV şarj eğrisi, doluluk regresyonu ve p95 hız testleri."""

import time

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app
from app.models import (
    ChargingCurveEstimator,
    OccupancyEstimator,
    RangeEstimator,
    TtlCache,
    cc_cv_power_factor,
)
from app.schemas.models import ChargingRequest, OccupancyRequest, RangeRequest


def test_ttl_cache_hit_expiration_and_eviction() -> None:
    with pytest.raises(ValueError, match="positive"):
        TtlCache[str, int](ttl_seconds=0.0)

    cache: TtlCache[str, int] = TtlCache(ttl_seconds=10.0, max_entries=2)
    cache.set("a", 1, now=100.0)
    cache.set("b", 2, now=101.0)
    assert cache.get("a", now=105.0) == 1
    cache.set("c", 3, now=106.0)
    assert cache.size == 2
    assert cache.get("b", now=106.0) is None
    assert cache.get("a", now=120.0) is None
    cache.clear()
    assert cache.size == 0


def test_range_model_v1_v2_physics_and_boundaries() -> None:
    estimator = RangeEstimator(ttl_seconds=30.0)
    mild = estimator.predict(
        RangeRequest(
            battery_soc=80.0,
            battery_capacity_kwh=88.5,
            speed_kmh=95.0,
            slope_pct=0.0,
            ambient_temp_c=20.0,
            weather_condition="clear",
            distance_to_target_km=180.0,
        )
    )
    harsh_winter = estimator.predict(
        RangeRequest(
            battery_soc=80.0,
            battery_capacity_kwh=88.5,
            speed_kmh=125.0,
            slope_pct=4.5,
            ambient_temp_c=-8.0,
            weather_condition="snow",
            distance_to_target_km=180.0,
        )
    )
    downhill = estimator.predict(
        RangeRequest(
            battery_soc=80.0,
            battery_capacity_kwh=88.5,
            speed_kmh=90.0,
            slope_pct=-3.5,
        )
    )

    assert mild.v2_range_km == mild.v1_range_km
    assert harsh_winter.v2_range_km < harsh_winter.v1_range_km
    assert harsh_winter.v2_range_km < mild.v2_range_km
    assert downhill.v1_range_km > mild.v1_range_km
    assert mild.can_reach_target is True
    assert 0.60 <= harsh_winter.confidence < mild.confidence <= 0.96

    with pytest.raises(ValidationError):
        RangeRequest(battery_soc=110.0, battery_capacity_kwh=80.0, speed_kmh=90.0)
    with pytest.raises(ValidationError):
        RangeRequest(battery_soc=50.0, battery_capacity_kwh=80.0, speed_kmh=-15.0)


def test_cc_cv_charging_curve_tapering_and_boundaries() -> None:
    assert cc_cv_power_factor(50.0) == 1.0
    assert cc_cv_power_factor(90.0) < 0.35
    assert cc_cv_power_factor(98.0) < cc_cv_power_factor(85.0)

    estimator = ChargingCurveEstimator(ttl_seconds=30.0)
    fast_band = estimator.predict(
        ChargingRequest(
            current_soc=20.0,
            target_soc=80.0,
            battery_capacity_kwh=88.5,
            connector_max_power_kw=180.0,
            vehicle_max_dc_kw=180.0,
            ambient_temp_c=22.0,
            price_per_kwh=9.0,
        )
    )
    taper_band = estimator.predict(
        ChargingRequest(
            current_soc=80.0,
            target_soc=100.0,
            battery_capacity_kwh=88.5,
            connector_max_power_kw=180.0,
            vehicle_max_dc_kw=180.0,
            ambient_temp_c=22.0,
            price_per_kwh=9.0,
        )
    )
    full_charge = estimator.predict(
        ChargingRequest(
            current_soc=15.0,
            target_soc=95.0,
            battery_capacity_kwh=88.5,
            connector_max_power_kw=180.0,
            ambient_temp_c=-5.0,
        )
    )

    assert fast_band.taper_minutes_above_80 == 0.0
    assert taper_band.taper_minutes_above_80 > 0.0
    assert taper_band.average_power_kw < fast_band.average_power_kw * 0.55
    assert full_charge.recommended_exit_soc == 80.0
    assert len(full_charge.curve_points) >= 5
    assert 0.68 <= full_charge.confidence <= 0.95

    with pytest.raises(ValidationError):
        ChargingRequest(
            current_soc=75.0,
            target_soc=70.0,
            battery_capacity_kwh=80.0,
            connector_max_power_kw=120.0,
        )


def test_occupancy_regression_and_faulted_station() -> None:
    estimator = OccupancyEstimator(ttl_seconds=30.0)
    night_clear = estimator.predict(
        OccupancyRequest(
            station_id="st-1",
            hour_of_day=3,
            is_weekend=False,
            eta_minutes=10.0,
            total_connectors=4,
            occupied_connectors=0,
            current_queue=0,
        )
    )
    weekend_peak = estimator.predict(
        OccupancyRequest(
            station_id="st-2",
            hour_of_day=17,
            is_weekend=True,
            eta_minutes=10.0,
            total_connectors=4,
            occupied_connectors=4,
            current_queue=3,
        )
    )
    all_faulted = estimator.predict(
        OccupancyRequest(
            station_id="st-3",
            hour_of_day=12,
            total_connectors=2,
            occupied_connectors=0,
            faulted_connectors=2,
        )
    )

    assert weekend_peak.predicted_occupancy > night_clear.predicted_occupancy
    assert weekend_peak.estimated_wait_minutes > night_clear.estimated_wait_minutes
    assert night_clear.load_label == "low"
    assert weekend_peak.load_label == "high"
    assert all_faulted.load_label == "unavailable"
    assert all_faulted.estimated_wait_minutes == 60.0

    with pytest.raises(ValidationError):
        OccupancyRequest(
            station_id="st-bad",
            hour_of_day=12,
            total_connectors=2,
            occupied_connectors=2,
            faulted_connectors=1,
        )


def test_model_api_endpoints_and_p95_latency_under_50ms() -> None:
    client = TestClient(create_app(Settings(demo_mode=True)))

    r_res = client.post(
        "/api/models/range",
        json={
            "battery_soc": 65.0,
            "battery_capacity_kwh": 88.5,
            "speed_kmh": 110.0,
            "slope_pct": 2.0,
            "ambient_temp_c": 12.0,
            "weather_condition": "rain",
            "distance_to_target_km": 150.0,
        },
    )
    assert r_res.status_code == 200
    assert "confidence" in r_res.json()

    c_res = client.post(
        "/api/models/charging",
        json={
            "current_soc": 18.0,
            "target_soc": 85.0,
            "battery_capacity_kwh": 88.5,
            "connector_max_power_kw": 180.0,
        },
    )
    assert c_res.status_code == 200
    assert c_res.json()["taper_minutes_above_80"] > 0.0

    o_res = client.post(
        "/api/models/occupancy",
        json={
            "station_id": "st-10",
            "hour_of_day": 16,
            "is_weekend": True,
            "total_connectors": 4,
            "occupied_connectors": 3,
            "current_queue": 1,
        },
    )
    assert o_res.status_code == 200
    assert "confidence" in o_res.json()

    # p95 < 50 ms önbellekli gecikme ölçümü (100 çağrı)
    estimator = ChargingCurveEstimator()
    req = ChargingRequest(
        current_soc=15.0,
        target_soc=90.0,
        battery_capacity_kwh=88.5,
        connector_max_power_kw=180.0,
    )
    latencies_ms: list[float] = []
    for _ in range(100):
        t0 = time.perf_counter()
        estimator.predict(req)
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    latencies_ms.sort()
    p95_ms = latencies_ms[94]
    assert p95_ms < 50.0
