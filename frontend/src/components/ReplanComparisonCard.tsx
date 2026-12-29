import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  History,
  RefreshCw,
} from "lucide-react";
import type { ReplanComparison, ReplanTrigger } from "../lib/agent-schemas";
import { REASON_LABELS, STRATEGY_LABELS, humanize } from "../lib/labels";

export interface ReplanComparisonCardProps {
  trigger: ReplanTrigger;
  comparison: ReplanComparison | null;
}

function signed(val: number, unit: string, digits: number): string {
  return `${val > 0 ? "+" : ""}${val.toFixed(digits)} ${unit}`;
}

function PlanBox({
  label,
  name,
  detail,
  isNew,
}: {
  label: string;
  name: string;
  detail: string;
  isNew: boolean;
}): JSX.Element {
  const Icon = isNew ? CheckCircle2 : History;
  return (
    <div className="min-w-0 rounded-lg bg-panel p-3">
      <p
        className={`flex items-center gap-1 text-xs font-medium ${
          isNew ? "text-emerald-700 dark:text-emerald-300" : "text-muted"
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </p>
      <p className="mt-1 font-semibold">{name}</p>
      <p className="text-xs tabular-nums text-muted">{detail}</p>
    </div>
  );
}

export function ReplanComparisonCard({
  trigger,
  comparison: c,
}: ReplanComparisonCardProps): JSX.Element {
  const Icon = trigger.needs_replan ? AlertTriangle : RefreshCw;
  return (
    <div
      aria-label="Önceki plan ve yeni plan karşılaştırması"
      className={`space-y-3 rounded-xl border p-3.5 text-sm ${
        trigger.needs_replan
          ? "border-amber-600/30 bg-amber-500/10"
          : "border-line bg-subtle"
      }`}
    >
      <div className="flex items-start gap-2">
        <Icon
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">
            Yeniden Planlama Gerekçesi: {REASON_LABELS[trigger.primary_reason]}
          </p>
          <p className="mt-0.5 text-muted">{humanize(trigger.explanation)}</p>
        </div>
      </div>
      {c && (
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <PlanBox
            isNew={false}
            label={`Önceki · ${STRATEGY_LABELS[c.previous_strategy]}`}
            name={c.previous_station_name}
            detail={`${c.previous_total_minutes.toFixed(1)} dk · ${c.previous_cost_tl.toFixed(0)} TL`}
          />
          <ArrowRight className="hidden h-4 w-4 text-muted sm:block" aria-hidden="true" />
          <PlanBox
            isNew
            label={`Yeni · ${STRATEGY_LABELS[c.new_strategy]}`}
            name={c.new_station_name}
            detail={`${signed(c.time_delta_minutes, "dk", 1)} · ${signed(c.cost_delta_tl, "TL", 0)}`}
          />
        </div>
      )}
    </div>
  );
}
