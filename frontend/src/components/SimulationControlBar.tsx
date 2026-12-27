import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Gauge,
  Pause,
  PauseCircle,
  Play,
  PlayCircle,
  RotateCcw,
  StepForward,
} from "lucide-react";
import type { SimulationControlState, SimulationSpeed } from "../lib/telemetry-schemas";

const SPEED_OPTIONS: readonly SimulationSpeed[] = [1, 2, 5];

export interface SimulationControlBarProps {
  control: SimulationControlState;
  demoMode: boolean;
  busy?: boolean;
  statusMessage?: string | null;
  errorMessage?: string | null;
  onTogglePause: () => void;
  onSelectSpeed: (speed: SimulationSpeed) => void;
  onSingleStep: () => void;
  onResetSeed: (seed: number) => void;
}

function StreamStatusPill({
  paused,
  speed,
}: {
  paused: boolean;
  speed: SimulationSpeed;
}): JSX.Element {
  if (paused) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-900 dark:text-amber-200">
        <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Duraklatıldı</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
      <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Canlı Akış · {speed}x</span>
    </span>
  );
}

function SpeedButtonGroup({
  activeSpeed,
  disabled,
  onSelectSpeed,
}: {
  activeSpeed: SimulationSpeed;
  disabled: boolean;
  onSelectSpeed: (speed: SimulationSpeed) => void;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label="Simülasyon hız çarpanı"
      className="inline-flex items-center rounded-lg border border-slate-300 p-0.5 dark:border-slate-700"
    >
      {SPEED_OPTIONS.map((spd) => {
        const active = activeSpeed === spd;
        return (
          <button
            key={spd}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            aria-label={`${spd}x Hız`}
            onClick={() => onSelectSpeed(spd)}
            className={`min-h-[44px] min-w-[48px] rounded-md px-3 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 ${
              active
                ? "bg-accent text-white"
                : "text-ink hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {spd}x
          </button>
        );
      })}
    </div>
  );
}

function SeedResetForm({
  seed,
  disabled,
  onResetSeed,
}: {
  seed: number;
  disabled: boolean;
  onResetSeed: (seed: number) => void;
}): JSX.Element {
  const [seedText, setSeedText] = useState<string>(String(seed));
  useEffect(() => {
    setSeedText(String(seed));
  }, [seed]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const parsed = Number.parseInt(seedText, 10);
    const valid =
      Number.isFinite(parsed) && parsed >= 0 && parsed <= 2147483647 ? parsed : seed;
    onResetSeed(valid);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      <label htmlFor="sim-seed-input" className="text-xs font-semibold text-muted">
        Seed:
      </label>
      <input
        id="sim-seed-input"
        type="number"
        min={0}
        max={2147483647}
        disabled={disabled}
        value={seedText}
        onChange={(e) => setSeedText(e.target.value)}
        aria-label="Simülasyon tohum değeri"
        className="min-h-[44px] w-24 rounded-lg border border-slate-300 bg-surface px-2.5 py-1.5 text-sm font-medium dark:border-slate-700"
      />
      <button
        type="submit"
        disabled={disabled}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
      >
        <RotateCcw className="h-4 w-4 text-rose-600" aria-hidden="true" />
        <span>Seed Sıfırla</span>
      </button>
    </form>
  );
}

export function SimulationControlBar({
  control,
  demoMode,
  busy = false,
  statusMessage = null,
  errorMessage = null,
  onTogglePause,
  onSelectSpeed,
  onSingleStep,
  onResetSeed,
}: SimulationControlBarProps): JSX.Element {
  const disabled = !demoMode || busy;
  return (
    <section
      aria-label="Canlı simülasyon akış kontrol çubuğu"
      className="space-y-3 rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-accent" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold">Simülasyon Akış Kontrolü</h2>
            <p className="text-xs text-muted">
              Adım #{control.tick} · Aktif Seed: {control.seed}
            </p>
          </div>
        </div>
        <StreamStatusPill paused={control.paused} speed={control.speed_multiplier} />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={control.paused}
          onClick={onTogglePause}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {control.paused ? (
            <Play className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4 text-amber-600" aria-hidden="true" />
          )}
          <span>{control.paused ? "Devam Et" : "Duraklat"}</span>
        </button>
        <SpeedButtonGroup
          activeSpeed={control.speed_multiplier}
          disabled={disabled}
          onSelectSpeed={onSelectSpeed}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={onSingleStep}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <StepForward className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Tek Adım</span>
        </button>
        <SeedResetForm
          seed={control.seed}
          disabled={disabled}
          onResetSeed={onResetSeed}
        />
      </div>

      {statusMessage && (
        <p aria-live="polite" className="text-xs font-medium text-muted">
          {statusMessage}
        </p>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-900 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </section>
  );
}
