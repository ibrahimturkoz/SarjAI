"""ŞarjAI Faz 9 — %100 çevrimdışı 3 tek-tık rehberli demo doğrulama ve sunum betiği."""

import asyncio
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.api.demo_runner import GUIDED_DEMO_PRESETS, execute_guided_demo  # noqa: E402
from app.core.audit_report import (  # noqa: E402
    build_trip_audit_report,
    render_trip_report_markdown,
)
from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.schemas.demo import GuidedDemoRunRequest, GuidedDemoRunResponse  # noqa: E402


def _format_scenario_line(result: GuidedDemoRunResponse) -> str:
    rec = (
        result.replan_result.recommendation
        if result.replan_result is not None
        else result.initial_recommendation.recommendation
    )
    return (
        f"[{result.preset_id}] Araç={result.active_vehicle_id} | "
        f"Strateji={result.strategy} | Öneri={rec.recommended_station_id} | "
        f"Güven={rec.confidence:.2f} | Süre={result.elapsed_ms:.1f} ms"
    )


async def run_all_guided_demos(seed: int = 42) -> list[GuidedDemoRunResponse]:
    """3 rehberli demo senaryosunu sırayla çalıştırır ve denetim raporunu doğrular."""
    app = create_app(Settings(demo_mode=True, llm_enabled=False, sim_seed=seed))
    results: list[GuidedDemoRunResponse] = []
    for preset in GUIDED_DEMO_PRESETS:
        outcome = await execute_guided_demo(
            payload=GuidedDemoRunRequest(preset_id=preset.preset_id, seed=seed),
            hub=app.state.hub,
            agent=app.state.decision_agent,
            planner=app.state.route_planner,
            charging_est=app.state.charging_estimator,
            store=app.state.audit_store,
        )
        results.append(outcome)

    events, _ = app.state.audit_store.list_events(limit=50)
    report = build_trip_audit_report(
        events=events,
        seed=app.state.hub.seed,
        active_tick=app.state.hub.tick,
        vehicle_filter=None,
    )
    markdown = render_trip_report_markdown(report)
    if "## Yönetici Özeti" not in markdown:
        msg = "Sefer denetim raporu doğrulaması başarısız."
        raise RuntimeError(msg)
    return results


def main() -> int:
    """Komut satırından 3 rehberli demo senaryosunu çalıştırıp Türkçe özet basar."""
    results = asyncio.run(run_all_guided_demos(seed=42))
    print("=== ŞarjAI v1.0.0 — 3 Rehberli Demo Senaryosu (%100 Çevrimdışı) ===")
    for item in results:
        print(_format_scenario_line(item))
        for trace in item.steps_executed:
            print(f"  Adım {trace.step_index} ({trace.layer}): {trace.description}")
    print("=== Tüm 3 demo senaryosu ve SQLite sefer raporu başarıyla doğrulandı ===")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
