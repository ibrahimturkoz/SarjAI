import { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BatteryWarning,
  CheckCircle2,
  Compass,
  Loader2,
  Play,
} from "lucide-react";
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

export interface GuidedDemoPanelProps {
  demoMode: boolean;
  autoFetchPresets?: boolean;
  initialPresets?: GuidedDemoPresetInfo[];
  onRunComplete?: (outcome: GuidedDemoRunResponse) => void;
}

function renderPresetIcon(presetId: GuidedDemoPresetId): JSX.Element {
  if (presetId === "bolu_critical_battery") {
    return <BatteryWarning className="h-4 w-4 text-rose-600" aria-hidden="true" />;
  }
  if (presetId === "target_station_fault_replan") {
    return <AlertOctagon className="h-4 w-4 text-amber-600" aria-hidden="true" />;
  }
  return <Compass className="h-4 w-4 text-emerald-600" aria-hidden="true" />;
}

interface PresetCardProps {
  preset: GuidedDemoPresetInfo;
  isActive: boolean;
  isRunning: boolean;
  disabled: boolean;
  onRun: (presetId: GuidedDemoPresetId) => void;
}

function PresetCard({
  preset,
  isActive,
  isRunning,
  disabled,
  onRun,
}: PresetCardProps): JSX.Element {
  return (
    <article
      className={`flex flex-col justify-between rounded-xl border p-4 transition ${
        isActive
          ? "border-sky-500 bg-sky-500/5 dark:border-sky-400"
          : "border-slate-200 bg-surface dark:border-slate-800"
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted">
            {renderPresetIcon(preset.preset_id)}
            <span>Senaryo #{preset.step_number}</span>
          </span>
          <span className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] font-semibold dark:border-slate-700">
            {preset.strategy === "safe" ? "En Güvenli" : "En Hızlı"}
          </span>
        </div>
        <h3 className="text-sm font-bold">{preset.title}</h3>
        <p className="text-xs text-muted">{preset.subtitle}</p>
        <ul className="space-y-1 text-xs text-muted">
          {preset.highlights.map((line) => (
            <li key={line} className="flex items-start gap-1.5">
              <span aria-hidden="true" className="font-bold text-accent">
                •
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        disabled={disabled}
        aria-label={`${preset.title} rehberli demo senaryosunu başlat`}
        onClick={() => onRun(preset.preset_id)}
        className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
      >
        {isRunning ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{isRunning ? "Çalıştırılıyor..." : "Tek Tıkla Çalıştır"}</span>
      </button>
    </article>
  );
}

export function GuidedDemoPanel({
  demoMode,
  autoFetchPresets = false,
  initialPresets,
  onRunComplete,
}: GuidedDemoPanelProps): JSX.Element | null {
  const [presets, setPresets] = useState<GuidedDemoPresetInfo[]>(
    initialPresets ?? [...DEFAULT_GUIDED_PRESETS],
  );
  const [runningId, setRunningId] = useState<GuidedDemoPresetId | null>(null);
  const [lastOutcome, setLastOutcome] = useState<GuidedDemoRunResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!demoMode || !autoFetchPresets) return;
    let active = true;
    fetchGuidedDemoPresets()
      .then((rows) => {
        if (active && rows.length > 0) setPresets(rows);
      })
      .catch(() => {
        // Çevrimdışı veya ön yükleme hatasında varsayılan 3 senaryo korunur.
      });
    return () => {
      active = false;
    };
  }, [demoMode, autoFetchPresets]);

  if (!demoMode) return null;

  const handleRun = async (presetId: GuidedDemoPresetId): Promise<void> => {
    setRunningId(presetId);
    setErrorText(null);
    try {
      const outcome = await runGuidedDemoPreset(presetId, 42);
      setLastOutcome(outcome);
      onRunComplete?.(outcome);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Rehberli demo çalıştırılamadı");
    } finally {
      setRunningId(null);
    }
  };

  return (
    <section
      aria-label="Rehberli demo senaryoları paneli"
      className="space-y-4 rounded-xl border border-slate-200 bg-panel p-5 shadow-sm dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">
            Rehberli Sunum & Jüri Demosu (3 Tek-Tık Senaryo)
          </h2>
          <p className="text-xs text-muted">
            %100 çevrimdışı, tohumlu (Seed 42) uçtan uca simülasyon → model → rotalama →
            XAI ajan → denetim akışı.
          </p>
        </div>
        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          Çevrimdışı Hazır · v1.0.0
        </span>
      </div>

      {presets.length === 0 ? (
        <p className="text-xs text-muted">Tanımlı rehberli demo senaryosu bulunamadı.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {presets.map((preset) => (
            <PresetCard
              key={preset.preset_id}
              preset={preset}
              isActive={lastOutcome?.preset_id === preset.preset_id}
              isRunning={runningId === preset.preset_id}
              disabled={runningId !== null}
              onRun={(id) => void handleRun(id)}
            />
          ))}
        </div>
      )}

      {errorText && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-900 dark:text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorText}</span>
        </div>
      )}

      {lastOutcome && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{lastOutcome.title} tamamlandı</span>
            </span>
            <span>
              Araç: {lastOutcome.active_vehicle_id} · {lastOutcome.elapsed_ms.toFixed(1)}{" "}
              ms
            </span>
          </div>
          <p className="font-medium text-ink">{lastOutcome.narrative}</p>
          <ol className="grid gap-1.5 sm:grid-cols-2">
            {lastOutcome.steps_executed.map((step) => (
              <li
                key={`${step.step_index}-${step.layer}`}
                className="rounded border border-slate-200/80 bg-panel px-2.5 py-1.5 text-[11px] dark:border-slate-700"
              >
                <strong className="font-semibold">
                  Adım {step.step_index} ({step.layer}):
                </strong>{" "}
                {step.description}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
