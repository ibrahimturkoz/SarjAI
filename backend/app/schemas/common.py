"""Ortak enum ve temel yanıt şemaları."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class OperationalStatus(str, Enum):
    """İstasyon ve soket operasyonel durumları (renk + ikon + metin eşleşmeli)."""

    AVAILABLE = "available"
    OCCUPIED = "occupied"
    FAULTED = "faulted"


class ConnectorType(str, Enum):
    """Desteklenen elektrikli araç şarj soket tipleri."""

    CCS2 = "CCS2"
    CHADEMO = "CHAdeMO"
    TYPE2 = "Type2"


class ScenarioType(str, Enum):
    """Demo ve simülasyon senaryo tipleri."""

    NORMAL = "normal"
    CRITICAL_BATTERY = "critical_battery"
    STATION_FAULT = "station_fault"


class HealthResponse(BaseModel):
    """Sistem sağlık kontrolü yanıt şeması."""

    model_config = ConfigDict(extra="forbid")

    status: str = Field(default="ok", min_length=2, max_length=16)
    phase: str = Field(default="0-foundation", min_length=1, max_length=32)
    demo_mode: bool
