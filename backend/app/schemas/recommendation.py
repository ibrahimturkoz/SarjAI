"""Ajan şarj istasyonu önerisi (Recommendation) şemaları."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StationCandidate(BaseModel):
    """Karşılaştırılan aday istasyon süre ve doluluk özeti."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    station_name: str = Field(..., min_length=1, max_length=120)
    travel_minutes: float = Field(..., ge=0.0, le=1440.0)
    wait_minutes: float = Field(..., ge=0.0, le=1440.0)
    charge_minutes: float = Field(..., ge=0.0, le=1440.0)
    total_minutes: float = Field(..., ge=0.0, le=4320.0)
    predicted_occupancy: float = Field(..., ge=0.0, le=1.0)


class Recommendation(BaseModel):
    """Kural tabanlı veya LLM destekli gerekçeli rota/şarj önerisi."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    vehicle_id: str = Field(..., min_length=1, max_length=64)
    recommended_station_id: str = Field(..., min_length=1, max_length=64)
    summary: str = Field(..., min_length=1, max_length=280)
    rationale: list[str] = Field(..., min_length=1, max_length=10)
    alternatives: list[StationCandidate] = Field(..., min_length=2, max_length=10)
    confidence: float = Field(..., ge=0.0, le=1.0)
    is_fallback: bool = True
    created_at: datetime

    @model_validator(mode="after")
    def validate_recommended_in_alternatives(self) -> "Recommendation":
        """Önerilen istasyonun karşılaştırılan adaylar arasında olmasını doğrular."""
        candidate_ids = {item.station_id for item in self.alternatives}
        if self.recommended_station_id not in candidate_ids:
            msg = "recommended_station_id must exist within alternatives"
            raise ValueError(msg)
        return self
