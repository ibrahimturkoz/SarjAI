"""Faz 7 telemetri eğrileri (CC-CV & koridor SoC/rakım) ve simülasyon kontrol şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.models import ChargingEstimate
from app.schemas.routing import RoutingStrategy
from app.schemas.ws import WsDeltaMessage, WsSnapshotMessage

SimulationSpeed = Literal[1, 2, 5]
SimulationControlAction = Literal["pause", "resume", "set_speed", "step", "reset"]


class SimulationControlState(BaseModel):
    """Canlı simülasyon akış hızı, duraklatma ve tohum (seed) durumu."""

    model_config = ConfigDict(extra="forbid")

    paused: bool
    speed_multiplier: SimulationSpeed = 1
    tick: int = Field(..., ge=0)
    seed: int = Field(..., ge=0)


class SimulationControlRequest(BaseModel):
    """Simülasyon kontrol çubuğundan gönderilen hız, adım veya sıfırlama komutu."""

    model_config = ConfigDict(extra="forbid")

    action: SimulationControlAction
    speed_multiplier: SimulationSpeed | None = None
    seed: int | None = Field(default=None, ge=0, le=2_147_483_647)

    @model_validator(mode="after")
    def validate_speed_requirement(self) -> "SimulationControlRequest":
        """set_speed eyleminde geçerli hız çarpanının verilmesini zorunlu kılar."""
        if self.action == "set_speed" and self.speed_multiplier is None:
            msg = "speed_multiplier is required when action is set_speed"
            raise ValueError(msg)
        return self


class SimulationControlResponse(BaseModel):
    """Simülasyon kontrol komutu sonucu ve varsa senkron delta/snapshot verisi."""

    model_config = ConfigDict(extra="forbid")

    control: SimulationControlState
    snapshot: WsSnapshotMessage | None = None
    delta: WsDeltaMessage | None = None


class CorridorElevationPoint(BaseModel):
    """Koridor üzerindeki tekil kilometre noktasında rakım, eğim ve batarya SoC değeri."""

    model_config = ConfigDict(extra="forbid")

    corridor_km: float = Field(..., ge=0.0, le=600.0)
    elevation_m: float = Field(..., ge=0.0, le=3000.0)
    slope_pct: float = Field(..., ge=-30.0, le=30.0)
    soc_pct: float = Field(..., ge=0.0, le=100.0)
    segment_name: str = Field(..., min_length=1, max_length=120)
    is_charging_stop: bool = False
    station_name: str | None = Field(default=None, max_length=120)
    soc_jump_from_pct: float | None = Field(default=None, ge=0.0, le=100.0)


class VehicleTelemetryProfile(BaseModel):
    """Seçili araç için CC-CV şarj eğrisi ve koridor SoC/rakım profil paketi."""

    model_config = ConfigDict(extra="forbid")

    vehicle_id: str = Field(..., min_length=1, max_length=64)
    strategy: RoutingStrategy
    connector_power_kw: float = Field(..., gt=0.0, le=500.0)
    current_soc_pct: float = Field(..., ge=0.0, le=100.0)
    target_soc_pct: float = Field(..., gt=0.0, le=100.0)
    taper_knee_soc_pct: float = Field(default=80.0, ge=50.0, le=95.0)
    power_at_knee_kw: float = Field(..., gt=0.0, le=500.0)
    minutes_to_knee: float = Field(..., ge=0.0)
    charging: ChargingEstimate
    corridor_points: list[CorridorElevationPoint] = Field(..., min_length=2, max_length=64)
    min_soc_pct: float = Field(..., ge=0.0, le=100.0)
    peak_elevation_m: float = Field(..., ge=0.0, le=3000.0)
    control: SimulationControlState
