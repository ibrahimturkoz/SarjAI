"""Faz 8 stdlib sqlite3 tabanlı değiştirilemez (append-only) karar ve anomali denetim deposu."""

import hashlib
import json
import re
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path

from app.schemas.agent import AgentRecommendResponse, ScoredStation
from app.schemas.audit import (
    AuditCandidateBrief,
    AuditCategory,
    AuditEventRecord,
    AuditSeverity,
)
from app.schemas.common import ScenarioType
from app.schemas.replan import AgentReplanResponse
from app.schemas.routing import RoutingStrategy
from app.schemas.scenario import Scenario

_REDACT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:sk|rk|pk)-[A-Za-z0-9]{10,}\b", re.IGNORECASE),
    re.compile(r"\b(?:api_key|llm_api_key|password|secret)\s*[=:]\s*\S+", re.IGNORECASE),
    re.compile(r"\b(?:bearer|authorization:)\s*\S+", re.IGNORECASE),
    re.compile(r"driver_note\s*[=:]?\s*\S*", re.IGNORECASE),
    re.compile(r"<\s*script[^>]*>", re.IGNORECASE),
    re.compile(r"javascript:\S*", re.IGNORECASE),
)

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    tick INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    event_type TEXT NOT NULL,
    vehicle_id TEXT,
    station_id TEXT,
    previous_station_id TEXT,
    strategy TEXT,
    confidence REAL,
    is_fallback INTEGER NOT NULL,
    prompt_injection_blocked INTEGER NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    rationale_json TEXT NOT NULL,
    top_candidates_json TEXT NOT NULL,
    integrity_sha256 TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_vehicle ON audit_events (vehicle_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_category ON audit_events (category, id DESC);
CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
BEFORE UPDATE ON audit_events
BEGIN
    SELECT RAISE(ABORT, 'Audit records are immutable (append-only)');
END;
CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
BEFORE DELETE ON audit_events
BEGIN
    SELECT RAISE(ABORT, 'Audit records cannot be deleted (append-only)');
END;
"""

_SCENARIO_TITLES: dict[ScenarioType, tuple[str, AuditSeverity]] = {
    ScenarioType.NORMAL: ("Normal Koridor Seyir Senaryosu Tetiklendi", "info"),
    ScenarioType.CRITICAL_BATTERY: ("Kritik Batarya Senaryosu Tetiklendi", "critical"),
    ScenarioType.STATION_FAULT: ("İstasyon Arızası Senaryosu Tetiklendi", "critical"),
}


def scrub_audit_text(raw: str, max_len: int) -> str:
    """Metindeki olası anahtar, token veya enjeksiyon kalıplarını temizleyip kısaltır."""
    cleaned = raw.strip()
    for pattern in _REDACT_PATTERNS:
        cleaned = pattern.sub("[MASKELENDI]", cleaned)
    return cleaned[:max_len]


def _to_candidate_briefs(scored: list[ScoredStation]) -> list[AuditCandidateBrief]:
    return [
        AuditCandidateBrief(
            station_id=item.station_id,
            station_name=scrub_audit_text(item.station_name, 120),
            composite_score=item.composite_score,
            total_minutes=item.total_minutes,
            estimated_cost_tl=item.estimated_cost_tl,
            arrival_soc_pct=item.arrival_soc_pct,
        )
        for item in scored[:3]
    ]


def _compute_digest(payload: dict[str, object]) -> str:
    canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _row_to_record(row: sqlite3.Row) -> AuditEventRecord:
    raw_rationale = json.loads(str(row["rationale_json"]))
    raw_candidates = json.loads(str(row["top_candidates_json"]))
    return AuditEventRecord(
        id=int(row["id"]),
        created_at=datetime.fromisoformat(str(row["created_at"])),
        tick=int(row["tick"]),
        seed=int(row["seed"]),
        category=row["category"],
        severity=row["severity"],
        event_type=str(row["event_type"]),
        vehicle_id=row["vehicle_id"],
        station_id=row["station_id"],
        previous_station_id=row["previous_station_id"],
        strategy=row["strategy"],
        confidence=float(row["confidence"]) if row["confidence"] is not None else None,
        is_fallback=bool(row["is_fallback"]),
        prompt_injection_blocked=bool(row["prompt_injection_blocked"]),
        title=str(row["title"]),
        summary=str(row["summary"]),
        rationale=[str(item) for item in raw_rationale],
        top_candidates=[AuditCandidateBrief.model_validate(item) for item in raw_candidates],
        integrity_sha256=str(row["integrity_sha256"]),
    )


class AuditLogStore:
    """SQLite üzerinde çalışan thread-safe ve append-only karar/anomali denetim deposu."""

    def __init__(self, db_path: str = ":memory:") -> None:
        if db_path != ":memory:":
            Path(db_path).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)
        self._db_path = db_path
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._conn.executescript(_SCHEMA_SQL)
            self._conn.commit()

    def close(self) -> None:
        """Açık SQLite bağlantısını güvenli biçimde kapatır."""
        with self._lock:
            self._conn.close()

    def _insert_validated(
        self,
        *,
        tick: int,
        seed: int,
        category: AuditCategory,
        severity: AuditSeverity,
        event_type: str,
        title: str,
        summary: str,
        vehicle_id: str | None = None,
        station_id: str | None = None,
        previous_station_id: str | None = None,
        strategy: RoutingStrategy | None = None,
        confidence: float | None = None,
        is_fallback: bool = True,
        prompt_injection_blocked: bool = False,
        rationale: list[str] | None = None,
        top_candidates: list[AuditCandidateBrief] | None = None,
    ) -> AuditEventRecord:
        now_iso = datetime.now(timezone.utc).isoformat()
        safe_title = scrub_audit_text(title, 140)
        safe_summary = scrub_audit_text(summary, 320)
        safe_rationale = [scrub_audit_text(item, 240) for item in (rationale or [])[:6] if item]
        candidates = list((top_candidates or [])[:5])
        cand_dicts = [item.model_dump(mode="json") for item in candidates]
        digest = _compute_digest(
            {
                "created_at": now_iso, "tick": tick, "seed": seed, "category": category,
                "event_type": event_type, "vehicle_id": vehicle_id, "station_id": station_id,
                "previous_station_id": previous_station_id, "strategy": strategy,
                "title": safe_title, "summary": safe_summary, "rationale": safe_rationale,
            }
        )
        with self._lock:
            cursor = self._conn.execute(
                """
                INSERT INTO audit_events (
                    created_at, tick, seed, category, severity, event_type,
                    vehicle_id, station_id, previous_station_id, strategy,
                    confidence, is_fallback, prompt_injection_blocked,
                    title, summary, rationale_json, top_candidates_json, integrity_sha256
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now_iso, tick, seed, category, severity, event_type,
                    vehicle_id, station_id, previous_station_id, strategy,
                    confidence, int(is_fallback), int(prompt_injection_blocked),
                    safe_title, safe_summary,
                    json.dumps(safe_rationale, ensure_ascii=False),
                    json.dumps(cand_dicts, ensure_ascii=False),
                    digest,
                ),
            )
            self._conn.commit()
            row_id = int(cursor.lastrowid or 1)
            row = self._conn.execute(
                "SELECT * FROM audit_events WHERE id = ?", (row_id,)
            ).fetchone()
        assert row is not None
        return _row_to_record(row)

    def record_scenario(self, *, scenario: Scenario, tick: int, seed: int) -> AuditEventRecord:
        """DEMO_MODE anomali senaryosu tetiklemesini ham girdi olmadan kaydeder."""
        title, severity = _SCENARIO_TITLES[scenario.scenario_type]
        parts: list[str] = [f"Adım #{tick} (Seed {seed})"]
        if scenario.target_vehicle_id:
            parts.append(f"Hedef araç: {scenario.target_vehicle_id}")
        if scenario.target_station_id:
            parts.append(f"Hedef istasyon: {scenario.target_station_id}")
        if scenario.battery_drop_to_soc is not None:
            parts.append(f"Batarya SoC %{scenario.battery_drop_to_soc:.1f} seviyesine çekildi")
        return self._insert_validated(
            tick=tick, seed=seed, category="scenario_trigger", severity=severity,
            event_type=scenario.scenario_type.value, title=title,
            summary=" · ".join(parts),
            vehicle_id=scenario.target_vehicle_id, station_id=scenario.target_station_id,
            rationale=[f"Deterministik senaryo kodu: {scenario.scenario_type.value}"],
        )

    def record_recommendation(
        self, *, response: AgentRecommendResponse, tick: int, seed: int
    ) -> AuditEventRecord:
        """Faz 5 ajan şarj durağı önerisini (driver_note hariç) denetim günlüğüne yazar."""
        rec = response.recommendation
        sev: AuditSeverity = "warning" if response.prompt_injection_blocked else "info"
        return self._insert_validated(
            tick=tick, seed=seed, category="agent_recommend", severity=sev,
            event_type=response.event_type,
            title=f"Ajan Şarj Önerisi ({response.strategy} → {rec.recommended_station_id})",
            summary=rec.summary, vehicle_id=rec.vehicle_id,
            station_id=rec.recommended_station_id, strategy=response.strategy,
            confidence=rec.confidence, is_fallback=rec.is_fallback,
            prompt_injection_blocked=response.prompt_injection_blocked,
            rationale=rec.rationale,
            top_candidates=_to_candidate_briefs(response.scored_candidates),
        )

    def record_replan(
        self, *, response: AgentReplanResponse, tick: int, seed: int
    ) -> AuditEventRecord:
        """Faz 6 canlı yeniden planlama kararını ve tetikleyici nedenini kaydeder."""
        rec = response.recommendation
        reason = response.trigger.primary_reason
        sev: AuditSeverity = (
            "critical"
            if reason in ("station_fault", "critical_battery")
            else ("warning" if response.trigger.needs_replan else "info")
        )
        prev_id = response.trigger.previous_station_id
        return self._insert_validated(
            tick=tick, seed=seed, category="agent_replan", severity=sev,
            event_type=reason,
            title=f"Yeniden Planlama ({reason} → {rec.recommended_station_id})",
            summary=rec.summary, vehicle_id=rec.vehicle_id,
            station_id=rec.recommended_station_id, previous_station_id=prev_id,
            strategy=response.strategy, confidence=rec.confidence,
            is_fallback=rec.is_fallback,
            prompt_injection_blocked=response.prompt_injection_blocked,
            rationale=rec.rationale,
            top_candidates=_to_candidate_briefs(response.scored_candidates),
        )

    def record_simulation_reset(self, *, tick: int, seed: int) -> AuditEventRecord:
        """Simülasyon tohum (seed) sıfırlama olayını denetim izine ekler."""
        return self._insert_validated(
            tick=tick, seed=seed, category="simulation_reset", severity="info",
            event_type="seed_reset",
            title=f"Simülasyon Tohum Sıfırlama (Seed {seed})",
            summary=f"Simülasyon akışı Seed {seed} ve Adım #{tick} durumuna sıfırlandı.",
            rationale=[f"Deterministik başlangıç tohumu: {seed}"],
        )

    def list_events(
        self,
        *,
        vehicle_id: str | None = None,
        category: AuditCategory | None = None,
        limit: int = 50,
    ) -> tuple[list[AuditEventRecord], int]:
        """Zaman çizelgesi kayıtlarını yeniden eskiye filtreleyerek döndürür."""
        clauses: list[str] = []
        params: list[object] = []
        if vehicle_id is not None:
            clauses.append("vehicle_id = ?")
            params.append(vehicle_id)
        if category is not None:
            clauses.append("category = ?")
            params.append(category)
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        safe_limit = max(1, min(200, limit))
        with self._lock:
            cnt_row = self._conn.execute(
                f"SELECT COUNT(*) AS cnt FROM audit_events {where_sql}", params  # noqa: S608
            ).fetchone()
            rows = self._conn.execute(
                f"SELECT * FROM audit_events {where_sql} ORDER BY id DESC LIMIT ?",  # noqa: S608
                [*params, safe_limit],
            ).fetchall()
        total = int(cnt_row["cnt"]) if cnt_row is not None else 0
        return [_row_to_record(row) for row in rows], total
