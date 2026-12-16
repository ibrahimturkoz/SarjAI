"""Faz 4 çok kriterli koridor grafı ve şarj rotalama veri şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.models import WeatherCondition

RoutingStrategy = Literal["fastest", "economical", "safe"]
WaypointKind = Literal["origin", "corridor", "charging_stop", "destination"]


class RoutePlanRequest(BaseModel):
    """Çok kriterli koridor rota ve şarj planlama isteği şeması."""

    model_config = ConfigDict(extra="forbid")

    vehicle_id: str | None = Field(default=None, min_length=1, max_length=64)
    origin_lat: float | None = Field(default=None, ge=38.5, le=42.5)
    origin_lon: float | None = Field(default=None, ge=27.5, le=34.5)
    destination_lat: float = Field(default=39.9208, ge=38.5, le=42.5)
    destination_lon: float = Field(default=32.8541, ge=27.5, le=34.5)
    battery_soc: float | None = Field(default=None, ge=0.0, le=100.0)
    battery_capacity_kwh: float = Field(default=88.5, gt=0.0, le=300.0)
    vehicle_max_dc_kw: float = Field(default=180.0, gt=0.0, le=400.0)
    cruise_speed_kmh: float = Field(default=105.0, gt=20.0, le=180.0)
    ambient_temp_c: float = Field(default=20.0, ge=-40.0, le=60.0)
    weather_condition: WeatherCondition = "clear"
    strategy: RoutingStrategy = "fastest"
    hour_of_day: int = Field(default=14, ge=0, le=23)
    is_weekend: bool = False

    @model_validator(mode="after")
    def validate_origin_or_vehicle(self) -> "RoutePlanRequest":
        """Araç kimliği verilmediğinde başlangıç konumu ve SoC alanlarını zorunlu kılar."""
        if self.vehicle_id is None:
            missing = (
                self.origin_lat is None
                or self.origin_lon is None
                or self.battery_soc is None
            )
            if missing:
                msg = (
                    "origin_lat, origin_lon, and battery_soc are required "
                    "when vehicle_id is omitted"
                )
                raise ValueError(msg)
        return self


class ChargingStopPlan(BaseModel):
    """Rota üzerindeki tekil şarj durağı ve hedef çıkış SoC planı."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    station_name: str = Field(..., min_length=1, max_length=120)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    corridor_km: float = Field(..., ge=0.0, le=600.0)
    detour_km: float = Field(..., ge=0.0, le=120.0)
    arrival_soc_pct: float = Field(..., ge=5.0, le=100.0)
    exit_soc_pct: float = Field(..., gt=5.0, le=100.0)
    connector_max_power_kw: float = Field(..., gt=0.0, le=500.0)
    wait_minutes: float = Field(..., ge=0.0, le=1440.0)
    charge_minutes: float = Field(..., gt=0.0, le=1440.0)
    detour_minutes: float = Field(..., ge=0.0, le=240.0)
    energy_added_kwh: float = Field(..., gt=0.0, le=300.0)
    estimated_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    price_per_kwh: float = Field(..., ge=0.0, le=100.0)
    predicted_occupancy: float = Field(..., ge=0.0, le=1.0)

    @model_validator(mode="after")
    def validate_stop_soc_gain(self) -> "ChargingStopPlan":
        """Çıkış batarya yüzdesinin varış yüzdesinden büyük olmasını doğrular."""
        if self.exit_soc_pct <= self.arrival_soc_pct:
            msg = "exit_soc_pct must be greater than arrival_soc_pct"
            raise ValueError(msg)
        return self


class CorridorSegmentTrace(BaseModel):
    """Koridor segmenti bazında eğim ve batarya SoC değişim izi."""

    model_config = ConfigDict(extra="forbid")

    segment_id: str = Field(..., min_length=1, max_length=32)
    name: str = Field(..., min_length=1, max_length=80)
    start_km: float = Field(..., ge=0.0, le=600.0)
    end_km: float = Field(..., ge=0.0, le=600.0)
    distance_km: float = Field(..., gt=0.0, le=600.0)
    slope_pct: float = Field(..., ge=-30.0, le=30.0)
    entry_soc_pct: float = Field(..., ge=0.0, le=100.0)
    exit_soc_pct: float = Field(..., ge=0.0, le=100.0)
    end_lat: float = Field(..., ge=-90.0, le=90.0)
    end_lon: float = Field(..., ge=-180.0, le=180.0)


class RouteWaypoint(BaseModel):
    """Harita rota çizimi için sıralı koridor ve şarj durağı noktası."""

    model_config = ConfigDict(extra="forbid")

    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    label: str = Field(..., min_length=1, max_length=120)
    kind: WaypointKind


class RoutePlanResponse(BaseModel):
    """Çok kriterli koridor rotalama ve şarj optimizasyonu çıktı şeması."""

    model_config = ConfigDict(extra="forbid")

    strategy: RoutingStrategy
    reachable: bool
    warning: str | None = Field(default=None, max_length=280)
    origin_km: float = Field(..., ge=0.0, le=600.0)
    destination_km: float = Field(..., ge=0.0, le=600.0)
    total_distance_km: float = Field(..., ge=0.0, le=1200.0)
    drive_minutes: float = Field(..., ge=0.0, le=2880.0)
    total_wait_minutes: float = Field(..., ge=0.0, le=2880.0)
    total_charge_minutes: float = Field(..., ge=0.0, le=2880.0)
    total_time_minutes: float = Field(..., ge=0.0, le=5760.0)
    total_energy_kwh: float = Field(..., ge=0.0, le=1000.0)
    total_charging_cost_tl: float = Field(..., ge=0.0, le=50000.0)
    arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)
    min_corridor_soc_pct: float = Field(..., ge=0.0, le=100.0)
    stops: list[ChargingStopPlan] = Field(default_factory=list, max_length=10)
    segments: list[CorridorSegmentTrace] = Field(default_factory=list, max_length=32)
    waypoints: list[RouteWaypoint] = Field(default_factory=list, max_length=64)
    confidence: float = Field(..., ge=0.0, le=1.0)
