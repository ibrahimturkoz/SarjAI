import type { KeyboardEvent } from "react";
import { Coins, ShieldCheck, Zap, type LucideIcon } from "lucide-react";
import { STRATEGY_LABELS } from "../lib/labels";
import type { RoutingStrategy } from "../schemas/common";

export interface StrategySelectorProps {
  value: RoutingStrategy;
  disabled?: boolean;
  onChange: (next: RoutingStrategy) => void;
}

const STRATEGY_OPTIONS: readonly {
  id: RoutingStrategy;
  hint: string;
  Icon: LucideIcon;
}[] = [
  { id: "fastest", hint: "Toplam süreyi en aza indirir", Icon: Zap },
  { id: "economical", hint: "Şarj maliyetini önceliklendirir", Icon: Coins },
  { id: "safe", hint: "Daha fazla batarya payı bırakır", Icon: ShieldCheck },
];

export function StrategySelector({
  value,
  disabled = false,
  onChange,
}: StrategySelectorProps): JSX.Element {
  const current = STRATEGY_OPTIONS.find((o) => o.id === value);

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    if (disabled || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + delta + STRATEGY_OPTIONS.length) % STRATEGY_OPTIONS.length;
    const group = event.currentTarget.parentElement;
    (group?.children[next] as HTMLElement | undefined)?.focus();
    onChange(STRATEGY_OPTIONS[next].id);
  };

  return (
    <div className="space-y-1.5">
      <div
        role="radiogroup"
        aria-label="Rotalama stratejisi seçici"
        className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1"
      >
        {STRATEGY_OPTIONS.map(({ id, hint, Icon }, idx) => (
          <button
            key={id}
            type="button"
            role="radio"
            title={hint}
            aria-checked={value === id}
            disabled={disabled}
            onClick={() => onChange(id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-medium transition-colors disabled:opacity-60 sm:text-sm ${
              value === id
                ? "bg-panel text-accent shadow-sm ring-1 ring-accent"
                : "text-muted hover:text-ink"
            }`}
          >
            <Icon className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
            <span>{STRATEGY_LABELS[id]}</span>
          </button>
        ))}
      </div>
      {current && <p className="px-1 text-xs text-muted">{current.hint}</p>}
    </div>
  );
}
