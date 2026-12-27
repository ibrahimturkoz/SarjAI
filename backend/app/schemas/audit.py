"""Faz 8 değiştirilemez (immutable) karar denetim günlüğü ve sefer raporu şemaları."""

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.routing import RoutingStrategy

AuditCategory = Literal[
    "scenario_trigger",
    "agent_recommend",
    "agent_replan",
    "simulation_reset",
]
AuditSeverity = Literal["info", "warning", "critical"]
AuditExportFormat = Literal["json", "md"]

_FORBIDDEN_AUDIT_PATTERNS: tuple[str, ...] = (
    "sk-",
    "api_key",
    "llm_api_key",
    "authorization:",
    "bearer ",
    "password=",
    "secret=",
    "<script",
    "javascript:",
    "driver_note",
)
_SECRET_KEY_REGEX = re.compile(r"\b(?:sk|rk|pk)-[A-Za-z0-9]{10,}\b", re.IGNORECASE)


def assert_safe_audit_text(value: str, field_name: str) -> str:
    """Denetim metninde API anahtarı, sır veya tehlikeli işaretleme bulunmadığını doğrular."""
    cleaned = value.strip()
    lowered = cleaned.lower()
    if _SECRET_KEY_REGEX.search(cleaned) or any(
        token in lowered for token in _FORBIDDEN_AUDIT_PATTERNS
    ):
        msg = f"Unsafe or secret token rejected in audit field '{field_name}'"
        raise ValueError(msg)
    return cleaned


class AuditCandidateBrief(BaseModel):
    """Denetim kaydında saklanan değiştirilemez (frozen) aday istasyon puan özeti."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    station_id: str = Field(..., min_length=1, max_length=64)
    station_name: str = Field(..., min_length=1, max_length=120)
    composite_score: float = Field(..., ge=0.0, le=100.0)
    total_minutes: float = Field(..., gt=0.0, le=4320.0)
    estimated_cost_tl: float = Field(..., ge=0.0, le=30000.0)
    arrival_soc_pct: float = Field(..., ge=0.0, le=100.0)


class AuditEventRecord(BaseModel):
    """SQLite denetim deposundaki tekil, zaman damgalı ve değiştirilemez olay kaydı."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    id: int = Field(..., ge=1)
    created_at: datetime
    tick: int = Field(..., ge=0)
    seed: int = Field(..., ge=0, le=2_147_483_647)
    category: AuditCategory
    severity: AuditSeverity
    event_type: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_-]+$")
    vehicle_id: str | None = Field(default=None, min_length=1, max_length=64)
    station_id: str | None = Field(default=None, min_length=1, max_length=64)
    previous_station_id: str | None = Field(default=None, min_length=1, max_length=64)
    strategy: RoutingStrategy | None = None
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    is_fallback: bool = True
    prompt_injection_blocked: bool = False
    title: str = Field(..., min_length=3, max_length=140)
    summary: str = Field(..., min_length=5, max_length=320)
    rationale: list[str] = Field(default_factory=list, max_length=6)
    top_candidates: list[AuditCandidateBrief] = Field(default_factory=list, max_length=5)
    integrity_sha256: str = Field(..., min_length=64, max_length=64, pattern=r"^[0-9a-f]{64}$")

    @field_validator("title")
    @classmethod
    def validate_title_safety(cls, value: str) -> str:
        """Başlık alanında sır veya ham kullanıcı kalıbı bulunmadığını denetler."""
        return assert_safe_audit_text(value, "title")

    @field_validator("summary")
    @classmethod
    def validate_summary_safety(cls, value: str) -> str:
        """Özet alanında sır veya ham kullanıcı kalıbı bulunmadığını denetler."""
        return assert_safe_audit_text(value, "summary")

    @field_validator("rationale")
    @classmethod
    def validate_rationale_safety(cls, items: list[str]) -> list[str]:
        """Her gerekçe satırının uzunluk ve sır güvenliği kurallarına uymasını sağlar."""
        cleaned: list[str] = []
        for item in items:
            safe = assert_safe_audit_text(item, "rationale")
            if len(safe) < 3 or len(safe) > 240:
                msg = "Audit rationale item must be between 3 and 240 characters"
                raise ValueError(msg)
            cleaned.append(safe)
        return cleaned


class AuditEventListResponse(BaseModel):
    """Filtrelenmiş karar ve anomali geçmişi zaman çizelgesi yanıt şeması."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    total: int = Field(..., ge=0)
    seed: int = Field(..., ge=0, le=2_147_483_647)
    tick: int = Field(..., ge=0)
    events: list[AuditEventRecord] = Field(default_factory=list, max_length=200)


class TripAuditSummary(BaseModel):
    """Sefer analiz raporunun toplu olay, anomali ve güvenlik metrikleri özeti."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    total_events: int = Field(..., ge=0)
    scenario_count: int = Field(..., ge=0)
    recommendation_count: int = Field(..., ge=0)
    replan_count: int = Field(..., ge=0)
    critical_count: int = Field(..., ge=0)
    fallback_decision_count: int = Field(..., ge=0)
    blocked_injection_count: int = Field(..., ge=0)
    mean_confidence: float | None = Field(default=None, ge=0.0, le=1.0)


class TripAuditReport(BaseModel):
    """Dışa aktarılan (.json / .md) doğrulanmış sefer analiz raporu kök şeması."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    report_version: Literal["1.0"] = "1.0"
    generated_at: datetime
    seed: int = Field(..., ge=0, le=2_147_483_647)
    active_tick: int = Field(..., ge=0)
    vehicle_filter: str | None = Field(default=None, min_length=1, max_length=64)
    summary: TripAuditSummary
    events: list[AuditEventRecord] = Field(default_factory=list, max_length=200)
