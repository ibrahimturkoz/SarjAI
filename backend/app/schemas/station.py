"""Şarj soketi (Connector) ve istasyon (Station) şemaları."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import ConnectorType, OperationalStatus


class Connector(BaseModel):
    """İstasyon üzerindeki tekil şarj soketi."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    connector_type: ConnectorType
    max_power_kw: float = Field(..., gt=0.0, le=500.0)
    status: OperationalStatus = OperationalStatus.AVAILABLE


class Station(BaseModel):
    """Şarj istasyonu veri modeli."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    status: OperationalStatus = OperationalStatus.AVAILABLE
    connectors: list[Connector] = Field(..., min_length=1, max_length=32)
    queue_count: int = Field(default=0, ge=0, le=100)
    price_per_kwh: float = Field(..., ge=0.0, le=100.0)
