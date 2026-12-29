import { useEffect, useState, type FormEvent } from "react";
import { Gauge, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import type { SimulationControlState, SimulationSpeed } from "../lib/telemetry-schemas";
import { CardHeader, ErrorNotice } from "./ui";

const SPEED_OPTIONS: readonly SimulationSpeed[] = [1, 2, 5];
const MAX_SEED = 2147483647;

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

function SpeedButtonGroup({
  active,
  disabled,
  onSelect,
}: {
  active: SimulationSpeed;
  disabled: boolean;
  onSelect: (speed: SimulationSpeed) => void;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label="Simülasyon hız çarpanı"
      className="inline-flex rounded-xl bg-subtle"
    >
      {SPEED_OPTIONS.map((spd) => (
        <button
          key={spd}
          type="button"
          disabled={disabled}
          aria-pressed={active === spd}
          aria-label={`${spd}x Hız`}
          onClick={() => onSelect(spd)}
          className={`min-h-[44px] min-w-[48px] rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 ${
            active === spd ? "bg-primary text-white" : "text-muted hover:text-ink"
          }`}
        >
          {spd}x
        </button>
      ))}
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
  useEffect(() => setSeedText(String(seed)), [seed]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const parsed = Number.parseInt(seedText, 10);
    onResetSeed(
      Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_SEED ? parsed : seed,
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-end gap-2 border-t border-line pt-4"
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Başlangıç değeri
        <input
          type="number"
          min={0}
          max={MAX_SEED}
          required
          disabled={disabled}
          value={seedText}
          onChange={(e) => setSeedText(e.target.value)}
          aria-label="Simülasyon tohum değeri"
          className="field w-32"
        />
      </label>
      <button type="submit" disabled={disabled} className="btn">
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Simülasyonu Sıfırla</span>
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
  const Icon = control.paused ? Play : Pause;
  return (
    <section
      aria-label="Canlı simülasyon akış kontrol çubuğu"
      className="card space-y-4 p-5"
    >
      <CardHeader icon={Gauge} title="Simülasyon" subtitle={`Adım ${control.tick}`}>
        <span className={`pill ${control.paused ? "tone-warn" : "tone-ok"}`}>
          {control.paused ? (
            <Pause className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Play className="h-3 w-3" aria-hidden="true" />
          )}
          {control.paused ? "Duraklatıldı" : `Çalışıyor · ${control.speed_multiplier}x`}
        </span>
      </CardHeader>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={disabled} onClick={onTogglePause} className="btn">
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span>{control.paused ? "Devam Et" : "Duraklat"}</span>
        </button>
        <SpeedButtonGroup
          active={control.speed_multiplier}
          disabled={disabled}
          onSelect={onSelectSpeed}
        />
        <button type="button" disabled={disabled} onClick={onSingleStep} className="btn">
          <StepForward className="h-4 w-4" aria-hidden="true" />
          <span>Tek Adım</span>
        </button>
      </div>
      <SeedResetForm seed={control.seed} disabled={disabled} onResetSeed={onResetSeed} />
      {!demoMode && (
        <p className="text-sm text-muted">
          Kontroller yalnızca demo modunda kullanılabilir.
        </p>
      )}
      {statusMessage && (
        <p aria-live="polite" className="text-sm text-muted">
          {statusMessage}
        </p>
      )}
      {errorMessage && <ErrorNotice text={errorMessage} />}
    </section>
  );
}
