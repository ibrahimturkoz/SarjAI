"""Simülasyon ve demo tetikleme senaryosu (Scenario) şeması."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import ScenarioType


class Scenario(BaseModel):
    """Tohumlu (seeded) ve tekrarlanabilir senaryo tanımı."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    scenario_type: ScenarioType
    seed: int = Field(default=42, ge=0, le=2_147_483_647)
    target_vehicle_id: str | None = Field(default=None, min_length=1, max_length=64)
    target_station_id: str | None = Field(default=None, min_length=1, max_length=64)
    battery_drop_to_soc: float | None = Field(default=None, ge=0.0, le=100.0)
