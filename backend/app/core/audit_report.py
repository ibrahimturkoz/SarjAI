"""Faz 8 doğrulanmış JSON ve Markdown sefer analiz raporu üreticisi."""

from datetime import datetime, timezone

from app.schemas.audit import (
    AuditCategory,
    AuditEventRecord,
    TripAuditReport,
    TripAuditSummary,
)

_CATEGORY_LABELS: dict[AuditCategory, str] = {
    "scenario_trigger": "Senaryo Tetiklemesi",
    "agent_recommend": "Ajan Şarj Önerisi",
    "agent_replan": "Canlı Yeniden Planlama",
    "simulation_reset": "Simülasyon Sıfırlama",
}


def build_trip_audit_summary(events: list[AuditEventRecord]) -> TripAuditSummary:
    """Denetim kayıtlarından toplu karar, anomali ve güvenlik metriklerini hesaplar."""
    confidences = [ev.confidence for ev in events if ev.confidence is not None]
    mean_conf = (
        round(sum(confidences) / len(confidences), 3) if confidences else None
    )
    decisions = [
        ev for ev in events if ev.category in ("agent_recommend", "agent_replan")
    ]
    return TripAuditSummary(
        total_events=len(events),
        scenario_count=sum(1 for ev in events if ev.category == "scenario_trigger"),
        recommendation_count=sum(1 for ev in events if ev.category == "agent_recommend"),
        replan_count=sum(1 for ev in events if ev.category == "agent_replan"),
        critical_count=sum(1 for ev in events if ev.severity == "critical"),
        fallback_decision_count=sum(1 for ev in decisions if ev.is_fallback),
        blocked_injection_count=sum(1 for ev in events if ev.prompt_injection_blocked),
        mean_confidence=mean_conf,
    )


def build_trip_audit_report(
    *,
    events: list[AuditEventRecord],
    seed: int,
    active_tick: int,
    vehicle_filter: str | None = None,
) -> TripAuditReport:
    """Pydantic şemasıyla doğrulanmış tam sefer denetim raporunu üretir."""
    return TripAuditReport(
        report_version="1.0",
        generated_at=datetime.now(timezone.utc),
        seed=seed,
        active_tick=active_tick,
        vehicle_filter=vehicle_filter,
        summary=build_trip_audit_summary(events),
        events=events,
    )


def _format_event_markdown(ev: AuditEventRecord) -> list[str]:
    ts = ev.created_at.strftime("%Y-%m-%d %H:%M:%S UTC")
    cat_label = _CATEGORY_LABELS[ev.category]
    veh_txt = ev.vehicle_id or "-"
    st_txt = (
        f"{ev.previous_station_id} -> {ev.station_id}"
        if ev.previous_station_id and ev.station_id
        else (ev.station_id or "-")
    )
    conf_txt = f"%{ev.confidence * 100:.1f}" if ev.confidence is not None else "-"
    lines = [
        f"### #{ev.id} · {ev.title}",
        (
            f"- **Zaman:** `{ts}` · **Adım:** `#{ev.tick}` · **Kategori:** {cat_label} "
            f"(`{ev.severity.upper()}`)"
        ),
        (
            f"- **Araç:** `{veh_txt}` · **İstasyon:** `{st_txt}` · "
            f"**Strateji:** `{ev.strategy or '-'}` · **Güven:** `{conf_txt}`"
        ),
        f"- **Özet:** {ev.summary}",
    ]
    if ev.rationale:
        lines.append("- **Karar Gerekçeleri:**")
        for item in ev.rationale:
            lines.append(f"  - {item}")
    if ev.top_candidates:
        cand_str = ", ".join(
            f"{c.station_name} ({c.composite_score:.1f}p, {c.total_minutes:.1f} dk)"
            for c in ev.top_candidates
        )
        lines.append(f"- **En İyi Adaylar:** {cand_str}")
    lines.append(f"- **SHA-256 Bütünlük Özeti:** `{ev.integrity_sha256[:16]}...`")
    lines.append("")
    return lines


def render_trip_report_markdown(report: TripAuditReport) -> str:
    """Doğrulanmış TripAuditReport nesnesini akademik/kurumsal Markdown raporuna dönüştürür."""
    s = report.summary
    mean_txt = f"%{s.mean_confidence * 100:.1f}" if s.mean_confidence is not None else "Yok"
    lines = [
        "# ŞarjAI Sefer Karar ve Anomali Denetim Raporu",
        "",
        f"- **Rapor Sürümü:** `v{report.report_version}`",
        f"- **Üretim Zamanı:** `{report.generated_at.strftime('%Y-%m-%d %H:%M:%S UTC')}`",
        (
            f"- **Aktif Simülasyon Tohumu (Seed):** `{report.seed}` · "
            f"**Adım:** `#{report.active_tick}`"
        ),
        f"- **Araç Filtresi:** `{report.vehicle_filter or 'Tüm Filo'}`",
        "",
        "## Yönetici Özeti",
        "",
        "| Metrik | Değer |",
        "|---|---|",
        f"| Toplam Denetim Olayı | {s.total_events} |",
        f"| Senaryo Tetiklemesi | {s.scenario_count} |",
        f"| Ajan İlk Önerisi | {s.recommendation_count} |",
        f"| Canlı Yeniden Planlama | {s.replan_count} |",
        f"| Kritik Seviye Olay | {s.critical_count} |",
        f"| Kural Tabanlı (Fallback) Karar | {s.fallback_decision_count} |",
        f"| Engellenen Prompt Enjeksiyonu | {s.blocked_injection_count} |",
        f"| Ortalama Karar Güveni | {mean_txt} |",
        "",
        "## Kronolojik Karar ve Anomali Zaman Çizelgesi",
        "",
    ]
    if not report.events:
        lines.append("_Bu sefer için henüz kaydedilmiş denetim olayı bulunmuyor._")
        lines.append("")
    else:
        chronological = sorted(report.events, key=lambda item: item.id)
        for ev in chronological:
            lines.extend(_format_event_markdown(ev))
    return "\n".join(lines)
