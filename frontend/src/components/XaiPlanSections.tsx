import { CheckCircle2, Sparkles } from "lucide-react";
import type { ActiveExplainPlan } from "../lib/agent-client";
import type { ReasoningStage, ReasoningStep } from "../lib/agent-schemas";

const STAGE_LABELS: Record<ReasoningStage, string> = {
  replan_trigger: "Tetikleyici",
  telemetry: "Telemetri",
  filtering: "Filtreleme",
  scoring: "Puanlama",
  comparison: "Karşılaştırma",
  decision: "Karar",
  plan_diff: "Eski vs Yeni",
  llm_review: "Doğrulama",
};

export function DecisionSummarySection({
  plan,
}: {
  plan: ActiveExplainPlan;
}): JSX.Element {
  const winner =
    plan.scoredCandidates.find(
      (c) => c.station_id === plan.recommendation.recommended_station_id,
    ) ?? plan.scoredCandidates[0];
  const kpis = [
    { label: "Bileşik Puan", val: `${winner.composite_score.toFixed(1)} / 100` },
    { label: "Toplam Süre", val: `${winner.total_minutes.toFixed(1)} dk` },
    { label: "Tahmini Maliyet", val: `${winner.estimated_cost_tl.toFixed(0)} TL` },
    {
      label: "Varış → Çıkış SoC",
      val: `%${winner.arrival_soc_pct.toFixed(1)} → %${winner.target_exit_soc_pct.toFixed(0)}`,
    },
  ];

  return (
    <div className="space-y-3 rounded-lg border border-emerald-600/30 bg-emerald-500/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-bold">
              Önerilen Şarj Durağı: {winner.station_name}
            </p>
            <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
              {plan.recommendation.summary}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-surface px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700">
          <Sparkles className="h-3 w-3 text-accent" aria-hidden="true" />
          <span>
            {plan.recommendation.is_fallback ? "Kural Motoru" : "LLM + Şema Onaylı"} ·
            Güven %{Math.round(plan.recommendation.confidence * 100)} · {plan.latencyMs}{" "}
            ms
          </span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-md border border-slate-200 bg-surface p-2.5 dark:border-slate-800"
          >
            <p className="text-[11px] text-muted">{kpi.label}</p>
            <p className="font-bold">{kpi.val}</p>
          </div>
        ))}
      </div>

      <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
        {plan.recommendation.rationale.slice(0, 4).map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function ReasoningChainList({ steps }: { steps: ReasoningStep[] }): JSX.Element {
  return (
    <ol
      aria-label="XAI düşünme zinciri adımları"
      className="space-y-2 rounded-lg border border-slate-200 bg-surface p-3.5 text-xs dark:border-slate-800"
    >
      {steps.map((step) => {
        const isHighlight = step.stage === "replan_trigger" || step.stage === "plan_diff";
        return (
          <li
            key={`${step.step_index}-${step.stage}`}
            className={`rounded-md border p-2.5 ${
              isHighlight
                ? "border-amber-500/40 bg-amber-500/10"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-700 text-[11px] font-bold text-white">
                {step.step_index}
              </span>
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                {STAGE_LABELS[step.stage]}
              </span>
              <span className="font-bold">{step.title}</span>
            </div>
            <p className="mt-1 pl-7 text-slate-700 dark:text-slate-300">{step.detail}</p>
          </li>
        );
      })}
    </ol>
  );
}
