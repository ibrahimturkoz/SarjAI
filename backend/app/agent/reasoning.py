"""Yapılandırılmış XAI düşünme adımları (ReasoningStep) ve kural gerekçesi üreticisi."""

from app.schemas.agent import AgentEventType, ReasoningStage, ReasoningStep, ScoredStation
from app.schemas.recommendation import StationCandidate
from app.schemas.replan import ReplanComparison, ReplanTrigger
from app.schemas.routing import RoutingStrategy
from app.schemas.vehicle import Vehicle

STRATEGY_LABELS: dict[RoutingStrategy, str] = {
    "fastest": "En Hızlı",
    "economical": "En Ekonomik",
    "safe": "En Güvenli",
}

EVENT_LABELS: dict[AgentEventType, str] = {
    "manual_replan": "Sürücü / Rota Planlama",
    "critical_battery": "Kritik Batarya Anomalisi",
    "station_fault": "Hedef İstasyon Arızası",
    "high_congestion": "Yüksek Kuyruk Yoğunluğu",
}


def to_station_candidates(scored: list[ScoredStation]) -> list[StationCandidate]:
    """ScoredStation satırlarını temel Recommendation.alternatives şemasına dönüştürür."""
    return [
        StationCandidate(
            station_id=row.station_id,
            station_name=row.station_name,
            travel_minutes=row.travel_minutes,
            wait_minutes=row.wait_minutes,
            charge_minutes=row.charge_minutes,
            total_minutes=row.total_minutes,
            predicted_occupancy=row.predicted_occupancy,
        )
        for row in scored
    ]


def build_rule_summary_and_rationale(
    scored: list[ScoredStation],
    strategy: RoutingStrategy,
    event_type: AgentEventType,
) -> tuple[str, list[str]]:
    """Kural tabanlı karardan Türkçe tek bakışta özet ve gerekçe maddeleri üretir."""
    winner, runner_up, third = scored[0], scored[1], scored[2]
    summary = (
        f"{STRATEGY_LABELS[strategy]} modda {winner.station_name} önerildi: toplam "
        f"{winner.total_minutes:.1f} dk, {winner.estimated_cost_tl:.0f} TL, güvenlik "
        f"{winner.safety_score:.0f}/100 (puan {winner.composite_score:.1f})."
    )
    t_diff = round(runner_up.total_minutes - winner.total_minutes, 1)
    c_diff = round(runner_up.estimated_cost_tl - winner.estimated_cost_tl, 1)
    rationale = [
        (
            f"{EVENT_LABELS[event_type]} kapsamında {len(scored)} alternatif puanlandı; "
            f"{winner.station_name} {winner.composite_score:.1f}/100 bileşik puanla lider seçildi."
        ),
        (
            f"Varış %{winner.arrival_soc_pct:.1f} → çıkış %{winner.target_exit_soc_pct:.0f} SoC "
            f"CC-CV planı ({winner.connector_max_power_kw:.0f} kW): "
            f"sürüş {winner.travel_minutes:.1f} dk, kuyruk {winner.wait_minutes:.1f} dk, "
            f"şarj {winner.charge_minutes:.1f} dk."
        ),
        (
            f"2. alternatif {runner_up.station_name} ({runner_up.composite_score:.1f} puan) ile "
            f"fark: süre {t_diff:+.1f} dk, maliyet {c_diff:+.1f} TL."
        ),
        (
            f"3. alternatif {third.station_name} ({third.composite_score:.1f} puan, toplam "
            f"{third.total_minutes:.1f} dk, doluluk %{third.predicted_occupancy * 100:.0f}) elendi."
        ),
    ]
    return summary[:280], rationale


def _step(idx: int, stage: ReasoningStage, title: str, detail: str) -> ReasoningStep:
    return ReasoningStep(step_index=idx, stage=stage, title=title, detail=detail[:280])


def _comparison_detail(scored: list[ScoredStation]) -> str:
    parts = [
        f"#{idx} {row.station_name} ({row.composite_score:.1f}p | {row.total_minutes:.1f}dk | "
        f"{row.estimated_cost_tl:.0f}TL | güv:{row.safety_score:.0f})"
        for idx, row in enumerate(scored[:3], start=1)
    ]
    return " vs ".join(parts)


def _initial_steps(
    vehicle: Vehicle,
    strategy: RoutingStrategy,
    event_type: AgentEventType,
    total_stations: int,
    evaluated_count: int,
    candidate_count: int,
) -> list[ReasoningStep]:
    return [
        _step(
            1, "telemetry", "Araç Telemetrisi ve Olay Analizi",
            f"{vehicle.name} SoC %{vehicle.battery_soc:.1f} ({vehicle.battery_capacity_kwh:.1f} "
            f"kWh), {vehicle.speed_kmh:.0f} km/s, {vehicle.ambient_temp_c:.1f}°C; "
            f"olay: {EVENT_LABELS[event_type]}.",
        ),
        _step(
            2, "filtering", "Koridor ve Güvenli Menzil Filtreleme",
            f"{total_stations} istasyondan arızalı/hariç tutulanlar elendi; erişilebilir "
            f"{evaluated_count} aktif aday puanlama havuzuna alındı.",
        ),
        _step(
            3, "scoring", f"{STRATEGY_LABELS[strategy]} Çok Kriterli Puanlama",
            f"Yol + ETA kuyruk + CC-CV tapering şarj + TL maliyet + güvenlik matrisiyle "
            f"ilk {candidate_count} alternatif sıralandı.",
        ),
    ]


def build_reasoning_steps(
    vehicle: Vehicle,
    strategy: RoutingStrategy,
    event_type: AgentEventType,
    total_stations: int,
    evaluated_count: int,
    scored: list[ScoredStation],
    is_fallback: bool,
    tool_count: int,
) -> list[ReasoningStep]:
    """Kademeli XAI paneli için 6 adımlı yapılandırılmış düşünme zinciri üretir."""
    winner = scored[0]
    llm_msg = (
        f"Deterministik kural tabanlı gerekçe kullanıldı (LLM kapalı/fallback; araç: {tool_count})."
        if is_fallback
        else f"Olay tabanlı LLM {tool_count} allowlist araç ve JSON şema kontrolüyle doğrulandı."
    )
    steps = _initial_steps(
        vehicle, strategy, event_type, total_stations, evaluated_count, len(scored)
    )
    steps.extend(
        [
            _step(
                4,
                "comparison",
                "En İyi 3 Alternatifin Karşılaştırması",
                _comparison_detail(scored),
            ),
            _step(
                5, "decision", "Optimal Şarj Durağı Seçimi",
                f"{winner.station_name} {winner.composite_score:.1f}/100 puanla seçildi (varış "
                f"%{winner.arrival_soc_pct:.1f} → hedef %{winner.target_exit_soc_pct:.0f} SoC, "
                f"toplam {winner.total_minutes:.1f} dk).",
            ),
            _step(6, "llm_review", "Gerekçe Doğrulama ve Güvenlik Kapısı", llm_msg),
        ]
    )
    return steps


def build_replan_reasoning_steps(
    vehicle: Vehicle,
    strategy: RoutingStrategy,
    event_type: AgentEventType,
    total_stations: int,
    evaluated_count: int,
    scored: list[ScoredStation],
    trigger: ReplanTrigger,
    comparison: ReplanComparison | None,
    is_fallback: bool,
    tool_count: int,
) -> list[ReasoningStep]:
    """Yeniden planlama tetikleyicisi ve eski-yeni karşılaştırmalı XAI adımlarını üretir."""
    base_steps = build_reasoning_steps(
        vehicle=vehicle,
        strategy=strategy,
        event_type=event_type,
        total_stations=total_stations,
        evaluated_count=evaluated_count,
        scored=scored,
        is_fallback=is_fallback,
        tool_count=tool_count,
    )
    ordered: list[tuple[ReasoningStage, str, str]] = [
        ("replan_trigger", "Yeniden Planlama Tetikleyici Analizi", trigger.explanation),
    ]
    for item in base_steps[:-1]:
        ordered.append((item.stage, item.title, item.detail))
    if comparison is not None:
        ordered.append(("plan_diff", "Eski Plan vs Yeni Plan Karşılaştırması", comparison.summary))
    last = base_steps[-1]
    ordered.append((last.stage, last.title, last.detail))
    return [_step(idx, stg, ttl, dtl) for idx, (stg, ttl, dtl) in enumerate(ordered, start=1)]
