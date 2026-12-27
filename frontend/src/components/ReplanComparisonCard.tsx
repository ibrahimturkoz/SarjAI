import { AlertTriangle, ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import type {
  ReplanComparison,
  ReplanTrigger,
  ReplanTriggerReason,
} from "../lib/agent-schemas";
import type { RoutingStrategy } from "../lib/schemas";

export interface ReplanComparisonCardProps {
  trigger: ReplanTrigger;
  comparison: ReplanComparison | null;
}

const REASON_LABELS: Record<ReplanTriggerReason, string> = {
  station_fault: "Hedef İstasyon Arızası",
  high_congestion: "Yüksek Kuyruk Yoğunluğu",
  critical_battery: "Kritik Batarya Anomalisi",
  battery_deviation: "Batarya Sapması",
  eta_delay: "ETA Gecikmesi",
  strategy_change: "Strateji Değişimi",
  manual_request: "Manuel Yeniden Planlama",
};

const STRATEGY_NAMES: Record<RoutingStrategy, string> = {
  fastest: "En Hızlı",
  economical: "En Ekonomik",
  safe: "En Güvenli",
};

function formatSigned(val: number, unit: string): string {
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1)} ${unit}`;
}

export function ReplanComparisonCard({
  trigger,
  comparison,
}: ReplanComparisonCardProps): JSX.Element {
  return (
    <div
      aria-label="Önceki plan ve yeni plan karşılaştırması"
      className="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          {trigger.needs_replan ? (
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
          ) : (
            <RefreshCw
              className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="font-bold text-amber-950 dark:text-amber-100">
              Yeniden Planlama Gerekçesi: {REASON_LABELS[trigger.primary_reason]}
            </p>
            <p className="mt-0.5 text-slate-700 dark:text-slate-200">
              {trigger.explanation}
            </p>
          </div>
        </div>
      </div>

      {comparison && (
        <div className="grid gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="rounded-md border border-amber-600/40 bg-surface p-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
              ⚠ Eski Plan ({STRATEGY_NAMES[comparison.previous_strategy]})
            </p>
            <p className="mt-0.5 font-bold">{comparison.previous_station_name}</p>
            <p className="text-muted">
              {comparison.previous_total_minutes.toFixed(1)} dk ·{" "}
              {comparison.previous_cost_tl.toFixed(0)} TL · Varış %
              {comparison.previous_arrival_soc_pct.toFixed(1)}
            </p>
          </div>

          <ArrowRight
            className="mx-auto hidden h-4 w-4 text-muted sm:block"
            aria-hidden="true"
          />

          <div className="rounded-md border border-emerald-600/50 bg-surface p-2.5">
            <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yeni Plan ({STRATEGY_NAMES[comparison.new_strategy]})</span>
            </p>
            <p className="mt-0.5 font-bold">{comparison.new_station_name}</p>
            <p className="text-muted">
              {comparison.new_total_minutes.toFixed(1)} dk (
              {formatSigned(comparison.time_delta_minutes, "dk")}) ·{" "}
              {comparison.new_cost_tl.toFixed(0)} TL (
              {formatSigned(comparison.cost_delta_tl, "TL")})
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
