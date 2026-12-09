"""Pydantic v2 şema doğrulama ve sınır değer birim testleri."""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.schemas import (
    Connector,
    ConnectorType,
    OperationalStatus,
    Recommendation,
    Scenario,
    ScenarioType,
    Station,
    StationCandidate,
    Vehicle,
)


def _sample_candidates() -> list[StationCandidate]:
    return [
        StationCandidate(
            station_id="st-1",
            station_name="Kadıköy Hızlı Şarj",
            travel_minutes=8.0,
            wait_minutes=2.0,
            charge_minutes=20.0,
            total_minutes=30.0,
            predicted_occupancy=0.45,
        ),
        StationCandidate(
            station_id="st-2",
            station_name="Ataşehir İstasyon",
            travel_minutes=12.0,
            wait_minutes=0.0,
            charge_minutes=25.0,
            total_minutes=37.0,
            predicted_occupancy=0.20,
        ),
    ]


def test_vehicle_valid_and_boundary_rejection() -> None:
    vehicle = Vehicle(
        id="veh-1",
        name="TOGG T10X Sim-1",
        lat=40.99,
        lon=29.02,
        battery_soc=68.5,
        battery_capacity_kwh=88.5,
        speed_kmh=95.0,
        destination_lat=40.76,
        destination_lon=29.94,
    )
    assert vehicle.battery_soc == 68.5

    with pytest.raises(ValidationError):
        Vehicle(
            id="veh-bad",
            name="Bad SoC",
            lat=40.0,
            lon=29.0,
            battery_soc=105.0,
            battery_capacity_kwh=80.0,
            speed_kmh=90.0,
            destination_lat=41.0,
            destination_lon=29.0,
        )

    with pytest.raises(ValidationError):
        Vehicle(
            id="veh-neg-speed",
            name="Neg Speed",
            lat=40.0,
            lon=29.0,
            battery_soc=50.0,
            battery_capacity_kwh=80.0,
            speed_kmh=-5.0,
            destination_lat=41.0,
            destination_lon=29.0,
        )


def test_station_and_connector_validation() -> None:
    connector = Connector(
        id="conn-1",
        connector_type=ConnectorType.CCS2,
        max_power_kw=180.0,
        status=OperationalStatus.AVAILABLE,
    )
    station = Station(
        id="st-1",
        name="Bolu Dağı DC",
        lat=40.73,
        lon=31.60,
        connectors=[connector],
        price_per_kwh=8.9,
    )
    assert station.connectors[0].max_power_kw == 180.0

    with pytest.raises(ValidationError):
        Station(
            id="st-empty",
            name="Soketsiz",
            lat=40.0,
            lon=30.0,
            connectors=[],
            price_per_kwh=7.5,
        )


def test_scenario_defaults_and_extra_forbid() -> None:
    scenario = Scenario(id="sc-1", scenario_type=ScenarioType.CRITICAL_BATTERY)
    assert scenario.seed == 42

    with pytest.raises(ValidationError):
        Scenario.model_validate(
            {"id": "sc-2", "scenario_type": "normal", "unknown_field": "forbidden"}
        )


def test_recommendation_requires_two_alternatives_and_matching_id() -> None:
    rec = Recommendation(
        id="rec-1",
        vehicle_id="veh-1",
        recommended_station_id="st-1",
        summary="Kadıköy Hızlı Şarj toplam 30 dk ile en hızlı seçenek.",
        rationale=["Toplam süre 7 dk daha kısa", "Tahmini doluluk %45"],
        alternatives=_sample_candidates(),
        confidence=0.88,
        created_at=datetime.now(timezone.utc),
    )
    assert rec.is_fallback is True

    with pytest.raises(ValidationError):
        Recommendation(
            id="rec-single",
            vehicle_id="veh-1",
            recommended_station_id="st-1",
            summary="Yetersiz alternatif",
            rationale=["Tek aday"],
            alternatives=_sample_candidates()[:1],
            confidence=0.8,
            created_at=datetime.now(timezone.utc),
        )

    with pytest.raises(ValidationError):
        Recommendation(
            id="rec-mismatch",
            vehicle_id="veh-1",
            recommended_station_id="st-999",
            summary="Adaylarda olmayan istasyon",
            rationale=["Geçersiz eşleşme"],
            alternatives=_sample_candidates(),
            confidence=0.8,
            created_at=datetime.now(timezone.utc),
        )
