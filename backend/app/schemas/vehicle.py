"""Elektrikli araç (Vehicle) telemetri ve durum şeması."""

from pydantic import BaseModel, ConfigDict, Field


class Vehicle(BaseModel):
    """Simüle edilen elektrikli aracın anlık durum modeli."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    battery_soc: float = Field(..., ge=0.0, le=100.0, description="Batarya yüzdesi (%)")
    battery_capacity_kwh: float = Field(..., gt=0.0, le=300.0)
    speed_kmh: float = Field(..., ge=0.0, le=250.0)
    slope_pct: float = Field(default=0.0, ge=-30.0, le=30.0)
    ambient_temp_c: float = Field(default=20.0, ge=-40.0, le=60.0)
    destination_lat: float = Field(..., ge=-90.0, le=90.0)
    destination_lon: float = Field(..., ge=-180.0, le=180.0)
