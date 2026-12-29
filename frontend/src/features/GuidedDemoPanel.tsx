import { useEffect, useState } from "react";
import {
  AlertOctagon,
  BatteryWarning,
  Compass,
  Loader2,
  Play,
  type LucideIcon,
} from "lucide-react";
import { DemoOutcome } from "../components/DemoOutcome";
import { ErrorNotice } from "../components/ui";
import {
  DEFAULT_GUIDED_PRESETS,
  fetchGuidedDemoPresets,
  runGuidedDemoPreset,
} from "../lib/demo-client";
import type {
  GuidedDemoPresetId,
  GuidedDemoPresetInfo,
  GuidedDemoRunResponse,
} from "../lib/demo-schemas";
import { DEMO_COPY, errorText } from "../lib/labels";

export interface GuidedDemoPanelProps {
  demoMode: boolean;
  autoFetchPresets?: boolean;
  initialPresets?: GuidedDemoPresetInfo[];
  onRunComplete?: (outcome: GuidedDemoRunResponse) => void;
  onRunningChange?: (running: boolean) => void;
}

const PRESET_ICONS: Record<GuidedDemoPresetId, { Icon: LucideIcon; tone: string }> = {
  normal_cruise: { Icon: Compass, tone: "tone-ok" },
  bolu_critical_battery: { Icon: BatteryWarning, tone: "tone-bad" },
  target_station_fault_replan: { Icon: AlertOctagon, tone: "tone-warn" },
};

function PresetButton({
  id,
  active,
  running,
  disabled,
  onRun,
}: {
  id: GuidedDemoPresetId;
  active: boolean;
  running: boolean;
  disabled: boolean;
  onRun: (id: GuidedDemoPresetId) => void;
}): JSX.Element {
  const { Icon, tone } = PRESET_ICONS[id];
  const { title, hint } = DEMO_COPY[id];
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${title} senaryosunu başlat`}
      onClick={() => onRun(id)}
      className={`group flex min-h-[44px] items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-wait disabled:opacity-60 ${
        active ? "border-accent bg-accent-soft" : "border-line hover:bg-subtle"
      }`}
    >
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tone}`}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted">
          {running ? "Çalıştırılıyor..." : hint}
        </span>
      </span>
      {running ? (
        <Loader2
          className="h-4 w-4 shrink-0 animate-spin text-accent"
          aria-hidden="true"
        />
      ) : (
        <Play className="h-4 w-4 shrink-0 fill-current text-accent" aria-hidden="true" />
      )}
    </button>
  );
}

export function GuidedDemoPanel({
  demoMode,
  autoFetchPresets = false,
  initialPresets,
  onRunComplete,
  onRunningChange,
}: GuidedDemoPanelProps): JSX.Element | null {
  const [presets, setPresets] = useState<GuidedDemoPresetInfo[]>(
    initialPresets ?? [...DEFAULT_GUIDED_PRESETS],
  );
  const [runningId, setRunningId] = useState<GuidedDemoPresetId | null>(null);
  const [lastOutcome, setLastOutcome] = useState<GuidedDemoRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!demoMode || !autoFetchPresets) return;
    let active = true;
    fetchGuidedDemoPresets()
      .then((rows) => {
        if (active && rows.length > 0) setPresets(rows);
      })
      .catch(() => undefined); // Varsayılan senaryolar korunur.
    return () => {
      active = false;
    };
  }, [demoMode, autoFetchPresets]);

  if (!demoMode) return null;

  const handleRun = async (presetId: GuidedDemoPresetId): Promise<void> => {
    setRunningId(presetId);
    setError(null);
    onRunningChange?.(true);
    try {
      const outcome = await runGuidedDemoPreset(presetId, 42);
      setLastOutcome(outcome);
      onRunComplete?.(outcome);
    } catch (err) {
      setError(errorText(err, "Rehberli demo çalıştırılamadı"));
    } finally {
      onRunningChange?.(false);
      setRunningId(null);
    }
  };

  return (
    <section aria-label="Rehberli demo senaryoları paneli" className="card space-y-3 p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="card-title">Hazır senaryolar</h2>
        <p className="card-subtitle">Tek tıkla çalıştırın, sonucu haritada izleyin.</p>
      </div>
      {presets.length === 0 ? (
        <p className="text-sm text-muted">Tanımlı rehberli demo senaryosu bulunamadı.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {presets.map(({ preset_id: id }) => (
            <PresetButton
              key={id}
              id={id}
              active={lastOutcome?.preset_id === id}
              running={runningId === id}
              disabled={runningId !== null}
              onRun={(next) => void handleRun(next)}
            />
          ))}
        </div>
      )}
      {error && <ErrorNotice text={error} />}
      {lastOutcome && (
        <DemoOutcome outcome={lastOutcome} onDismiss={() => setLastOutcome(null)} />
      )}
    </section>
  );
}
