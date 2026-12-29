import { CheckCircle2, X } from "lucide-react";
import type { GuidedDemoRunResponse } from "../lib/demo-schemas";
import { DEMO_COPY, buildNameLookup, humanize, layerLabel } from "../lib/labels";

export function DemoOutcome({
  outcome,
  onDismiss,
}: {
  outcome: GuidedDemoRunResponse;
  onDismiss: () => void;
}): JSX.Element {
  const names = buildNameLookup(outcome.snapshot.vehicles, outcome.snapshot.stations);
  const vehicle = names.get(outcome.active_vehicle_id) ?? outcome.active_vehicle_id;
  return (
    <div className="rounded-xl border border-emerald-600/25 bg-emerald-500/5 px-3.5 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <div role="status" aria-live="polite" className="min-w-0 py-1">
          <p className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {DEMO_COPY[outcome.preset_id].title} senaryosu tamamlandı
              <span className="font-normal text-muted"> · {vehicle}</span>
            </span>
          </p>
          <p className="mt-0.5 text-muted">{humanize(outcome.narrative, names)}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Senaryo sonucunu kapat"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-subtle"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-3 font-medium text-accent">
          Senaryo adımlarını göster ({outcome.steps_executed.length})
        </summary>
        <ol className="grid gap-2 pb-2 md:grid-cols-2 xl:grid-cols-3">
          {outcome.steps_executed.map((step) => (
            <li key={step.step_index} className="rounded-lg bg-panel px-3 py-2">
              <strong className="font-semibold">
                {step.step_index}. {layerLabel(step.layer)}:
              </strong>{" "}
              <span className="text-muted">{humanize(step.description, names)}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
