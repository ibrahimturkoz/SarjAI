"""Faz 3 menzil, CC-CV DC şarj eğrisi ve doluluk tahmin şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

WeatherCondition = Literal["clear", "rain", "snow", "headwind"]
LoadLabel = Literal["low", "moderate", "high", "unavailable"]


class RangeRequest(BaseModel):
    """Dinamik menzil tahmini (v1 + v2) girdi şeması."""

    model_config = ConfigDict(extra="forbid")

    battery_soc: float = Field(..., ge=0.0, le=100.0)
    battery_capacity_kwh: float = Field(..., gt=0.0, le=300.0)
    speed_kmh: float = Field(..., ge=0.0, le=250.0)
    slope_pct: float = Field(default=0.0, ge=-30.0, le=30.0)
    ambient_temp_c: float = Field(default=20.0, ge=-40.0, le=60.0)
    weather_condition: WeatherCondition = "clear"
    distance_to_target_km: float | None = Field(default=None, ge=0.0, le=2000.0)
    reserve_soc_pct: float = Field(default=10.0, ge=0.0, le=40.0)


class RangeEstimate(BaseModel):
    """Dinamik menzil modeli (v1 hız/eğim + v2 hava/rezerv) çıktı şeması."""

    model_config = ConfigDict(extra="forbid")

    v1_range_km: float = Field(..., ge=0.0)
    v2_range_km: float = Field(..., ge=0.0)
    safe_usable_range_km: float = Field(..., ge=0.0)
    consumption_kwh_per_km: float = Field(..., gt=0.0)
    can_reach_target: bool | None = None
    arrival_soc_estimate: float | None = Field(default=None, ge=0.0, le=100.0)
    confidence: float = Field(..., ge=0.0, le=1.0)


class ChargingCurvePoint(BaseModel):
    """CC-CV şarj eğrisi üzerindeki tekil örnekleme noktası (%SoC -> kW, dk)."""

    model_config = ConfigDict(extra="forbid")

    soc_pct: float = Field(..., ge=0.0, le=100.0)
    power_kw: float = Field(..., gt=0.0, le=500.0)
    elapsed_minutes: float = Field(..., ge=0.0)


class ChargingRequest(BaseModel):
    """CC-CV DC şarj süresi ve maliyet tahmini girdi şeması."""

    model_config = ConfigDict(extra="forbid")

    current_soc: float = Field(..., ge=0.0, lt=100.0)
    target_soc: float = Field(..., gt=0.0, le=100.0)
    battery_capacity_kwh: float = Field(..., gt=0.0, le=300.0)
    connector_max_power_kw: float = Field(..., gt=0.0, le=500.0)
    vehicle_max_dc_kw: float = Field(default=180.0, gt=0.0, le=400.0)
    ambient_temp_c: float = Field(default=20.0, ge=-40.0, le=60.0)
    price_per_kwh: float = Field(default=8.5, ge=0.0, le=100.0)

    @model_validator(mode="after")
    def validate_soc_direction(self) -> "ChargingRequest":
        """Hedef batarya yüzdesinin mevcut yüzdeden büyük olmasını zorunlu kılar."""
        if self.target_soc <= self.current_soc:
            msg = "target_soc must be greater than current_soc"
            raise ValueError(msg)
        return self


class ChargingEstimate(BaseModel):
    """CC-CV DC şarj eğrisi (%80 sonrası tapering dahil) çıktı şeması."""

    model_config = ConfigDict(extra="forbid")

    energy_added_kwh: float = Field(..., ge=0.0)
    charging_minutes: float = Field(..., ge=0.0)
    average_power_kw: float = Field(..., gt=0.0)
    peak_power_kw: float = Field(..., gt=0.0)
    taper_minutes_above_80: float = Field(..., ge=0.0)
    recommended_exit_soc: float = Field(..., ge=0.0, le=100.0)
    estimated_cost_tl: float = Field(..., ge=0.0)
    curve_points: list[ChargingCurvePoint] = Field(..., min_length=2)
    confidence: float = Field(..., ge=0.0, le=1.0)


class OccupancyRequest(BaseModel):
    """İstasyon varış anı doluluk ve bekleme süresi tahmini girdi şeması."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    hour_of_day: int = Field(..., ge=0, le=23)
    is_weekend: bool = False
    eta_minutes: float = Field(default=15.0, ge=0.0, le=360.0)
    total_connectors: int = Field(..., ge=1, le=32)
    occupied_connectors: int = Field(..., ge=0, le=32)
    faulted_connectors: int = Field(default=0, ge=0, le=32)
    current_queue: int = Field(default=0, ge=0, le=100)

    @model_validator(mode="after")
    def validate_connector_counts(self) -> "OccupancyRequest":
        """Dolu ve arızalı soket toplamının toplam soket sayısını aşmamasını doğrular."""
        if self.occupied_connectors + self.faulted_connectors > self.total_connectors:
            msg = "occupied_connectors + faulted_connectors cannot exceed total_connectors"
            raise ValueError(msg)
        return self


class OccupancyEstimate(BaseModel):
    """Saatlik profil + kuyruk regresyonlu doluluk tahmini çıktı şeması."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    predicted_occupancy: float = Field(..., ge=0.0, le=1.0)
    historical_baseline: float = Field(..., ge=0.0, le=1.0)
    estimated_wait_minutes: float = Field(..., ge=0.0)
    load_label: LoadLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
