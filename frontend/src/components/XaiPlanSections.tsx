import { CheckCircle2, Sparkles } from "lucide-react";
import { findWinner, type ActiveExplainPlan } from "../lib/agent-client";
import type { ReasoningStage, ReasoningStep } from "../lib/agent-schemas";
import { humanize, uniqueRationale } from "../lib/labels";
import { Metric } from "./ui";

const STAGE_LABELS: Record<ReasoningStage, string> = {
  replan_trigger: "Tetikleyici",
  telemetry: "Araç durumu",
  filtering: "Filtreleme",
  scoring: "Puanlama",
  comparison: "Karşılaştırma",
  decision: "Karar",
  plan_diff: "Plan farkı",
  llm_review: "Doğrulama",
};

export function DecisionSummarySection({
  plan,
}: {
  plan: ActiveExplainPlan;
}): JSX.Element {
  const winner = findWinner(plan);
  const rec = plan.recommendation;
  // Kural motorunun özeti aşağıdaki ölçümleri tekrar eder; yalnızca LLM özeti gösterilir.
  const showSummary = !rec.is_fallback;
  const reasons = uniqueRationale(rec.rationale, [
    rec.summary,
    plan.trigger?.explanation,
    plan.comparison?.summary,
  ])
    .filter((item) => !/^Varış .* CC-CV planı .*: sürüş /.test(item))
    .slice(0, 3);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-emerald-600/25 bg-emerald-500/5 p-4">
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Önerilen şarj durağı
        </p>
        <h3 className="mt-1 text-xl font-semibold tracking-tight">
          {winner.station_name}
        </h3>
        <p className="mt-0.5 text-sm text-muted">
          {winner.corridor_km.toFixed(0)}. km · {winner.connector_max_power_kw.toFixed(0)}{" "}
          kW · Güvenlik {winner.safety_score.toFixed(0)}/100
        </p>
        {showSummary && <p className="mt-2 text-sm">{humanize(rec.summary)}</p>}
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Metric
          label="Toplam süre"
          value={`${winner.total_minutes.toFixed(1)} dk`}
          hint={`Yol ${winner.travel_minutes.toFixed(0)} · Bekleme ${winner.wait_minutes.toFixed(0)} · Şarj ${winner.charge_minutes.toFixed(0)}`}
        />
        <Metric
          label="Tahmini maliyet"
          value={`${winner.estimated_cost_tl.toFixed(0)} TL`}
          hint={`${winner.energy_added_kwh.toFixed(1)} kWh enerji`}
        />
        <Metric
          label="Batarya (varış → çıkış)"
          value={`%${winner.arrival_soc_pct.toFixed(0)} → %${winner.target_exit_soc_pct.toFixed(0)}`}
        />
        <Metric
          label="Uygunluk puanı"
          value={`${winner.composite_score.toFixed(1)} / 100`}
        />
      </dl>

      {reasons.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Neden bu durak?</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {reasons.map((item) => (
              <li key={item}>{humanize(item)}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        {rec.is_fallback ? "Kural motoru" : "Yapay zekâ destekli"} · Güven %
        {Math.round(rec.confidence * 100)} · {plan.latencyMs} ms
      </p>
    </div>
  );
}

export function ReasoningChainList({ steps }: { steps: ReasoningStep[] }): JSX.Element {
  return (
    <ol
      aria-label="Karar adımları"
      className="space-y-4 rounded-xl bg-subtle p-4 text-sm"
    >
      {steps.map((step) => (
        <li key={`${step.step_index}-${step.stage}`} className="flex gap-3">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
            {step.step_index}
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted">{STAGE_LABELS[step.stage]}</p>
            <p className="font-semibold">{humanize(step.title)}</p>
            <p className="mt-0.5 text-muted">{humanize(step.detail)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
