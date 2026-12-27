"""Faz 5 AI karar ajanı, çoklu istasyon puanlama ve LLM doğrulama şemaları."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.models import WeatherCondition
from app.schemas.recommendation import Recommendation
from app.schemas.routing import RoutePlanResponse, RoutingStrategy

AgentEventType = Literal[
    "manual_replan",
    "critical_battery",
    "station_fault",
    "high_congestion",
]
ReasoningStage = Literal[
    "replan_trigger",
    "telemetry",
    "filtering",
    "scoring",
    "comparison",
    "decision",
    "plan_diff",
    "llm_review",
]
AllowedToolName = Literal[
    "get_station_load",
    "simulate_cc_cv_charge",
    "check_corridor_reachability",
]

_FORBIDDEN_OUTPUT_TOKENS: tuple[str, ...] = ("<script", "javascript:", "onerror=", "onload=")


class ReasoningStep(BaseModel):
    """Açıklanabilir karar zincirindeki (XAI) tekil düşünme adımı."""

    model_config = ConfigDict(extra="forbid")

    step_index: int = Field(..., ge=1, le=12)
    stage: ReasoningStage
    title: str = Field(..., min_length=1, max_length=100)
    detail: str = Field(..., min_length=1, max_length=280)


class ScoredStation(BaseModel):
    """Çok kriterli puanlama matrisindeki tekil aday şarj istasyonu satırı."""

    model_config = ConfigDict(extra="forbid")

    station_id: str = Field(..., min_length=1, max_length=64)
    station_name: str = Field(..., min_length=1, max_length=120)
    corridor_km: float = Field(..., ge=0.0, le=600.0)
    detour_km: float = Field(..., ge=0.0, le=120.0)
    arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)
    target_exit_soc_pct: float = Field(..., gt=5.0, le=100.0)
    connector_max_power_kw: float = Field(..., gt=0.0, le=500.0)
    travel_minutes: float = Field(..., ge=0.0, le=1440.0)
    wait_minutes: float = Field(..., ge=0.0, le=1440.0)
    charge_minutes: float = Field(..., gt=0.0, le=1440.0)
    total_minutes: float = Field(..., gt=0.0, le=4320.0)
    energy_added_kwh: float = Field(..., gt=0.0, le=300.0)
    estimated_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    predicted_occupancy: float = Field(..., ge=0.0, le=1.0)
    safety_score: float = Field(..., ge=0.0, le=100.0)
    composite_score: float = Field(..., ge=0.0, le=100.0)

    @model_validator(mode="after")
    def validate_exit_above_arrival(self) -> "ScoredStation":
        """Hedef çıkış batarya yüzdesinin varış yüzdesinden büyük olmasını doğrular."""
        if self.target_exit_soc_pct <= self.arrival_soc_pct:
            msg = "target_exit_soc_pct must be greater than arrival_soc_pct"
            raise ValueError(msg)
        return self


class ToolCallRecord(BaseModel):
    """LLM gerekçe katmanının çağırdığı allowlist aracının denetim özeti."""

    model_config = ConfigDict(extra="forbid")

    tool_name: AllowedToolName
    station_id: str = Field(..., min_length=1, max_length=64)
    summary: str = Field(..., min_length=1, max_length=200)


class LlmJustificationOutput(BaseModel):
    """LLM tarafından üretilen yapılandırılmış JSON gerekçe çıktısı şeması."""

    model_config = ConfigDict(extra="forbid")

    recommended_station_id: str = Field(..., min_length=1, max_length=64)
    summary: str = Field(..., min_length=10, max_length=280)
    rationale: list[str] = Field(..., min_length=2, max_length=6)

    @field_validator("summary")
    @classmethod
    def reject_unsafe_summary(cls, value: str) -> str:
        """Özet metninde tehlikeli HTML/script kalıplarını reddeder."""
        lowered = value.lower()
        if any(token in lowered for token in _FORBIDDEN_OUTPUT_TOKENS):
            msg = "Unsafe markup detected in LLM summary"
            raise ValueError(msg)
        return value.strip()

    @field_validator("rationale")
    @classmethod
    def validate_rationale_items(cls, items: list[str]) -> list[str]:
        """Her gerekçe maddesinin uzunluk ve güvenlik kurallarına uymasını sağlar."""
        cleaned: list[str] = []
        for item in items:
            stripped = item.strip()
            if len(stripped) < 4 or len(stripped) > 220:
                msg = "Each rationale item must be between 4 and 220 characters"
                raise ValueError(msg)
            lowered = stripped.lower()
            if any(token in lowered for token in _FORBIDDEN_OUTPUT_TOKENS):
                msg = "Unsafe markup detected in LLM rationale"
                raise ValueError(msg)
            cleaned.append(stripped)
        return cleaned


class AgentRecommendRequest(BaseModel):
    """Karar ajanı çoklu istasyon öneri ve gerekçelendirme isteği."""

    model_config = ConfigDict(extra="forbid")

    vehicle_id: str = Field(..., min_length=1, max_length=64)
    strategy: RoutingStrategy = "fastest"
    event_type: AgentEventType = "manual_replan"
    weather_condition: WeatherCondition = "clear"
    hour_of_day: int = Field(default=14, ge=0, le=23)
    is_weekend: bool = False
    max_alternatives: int = Field(default=5, ge=3, le=10)
    excluded_station_ids: list[str] = Field(default_factory=list, max_length=20)
    driver_note: str | None = Field(default=None, max_length=240)


class AgentRecommendResponse(BaseModel):
    """Çoklu istasyon puanlama matrisi, düşünme adımları ve öneri yanıt şeması."""

    model_config = ConfigDict(extra="forbid")

    strategy: RoutingStrategy
    event_type: AgentEventType
    recommendation: Recommendation
    scored_candidates: list[ScoredStation] = Field(..., min_length=3, max_length=10)
    reasoning_steps: list[ReasoningStep] = Field(..., min_length=4, max_length=10)
    tool_calls: list[ToolCallRecord] = Field(default_factory=list, max_length=6)
    context_tokens_used: int = Field(default=0, ge=0, le=2000)
    prompt_injection_blocked: bool = False
    route_plan: RoutePlanResponse | None = None

    @model_validator(mode="after")
    def validate_winner_consistency(self) -> "AgentRecommendResponse":
        """Önerilen istasyonun puanlanan adaylar içinde yer aldığını doğrular."""
        scored_ids = {row.station_id for row in self.scored_candidates}
        if self.recommendation.recommended_station_id not in scored_ids:
            msg = "recommended_station_id must exist in scored_candidates"
            raise ValueError(msg)
        return self
