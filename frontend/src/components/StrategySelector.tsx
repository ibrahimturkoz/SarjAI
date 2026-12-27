import type { KeyboardEvent } from "react";
import { Coins, ShieldCheck, Zap } from "lucide-react";
import type { RoutingStrategy } from "../lib/schemas";

export interface StrategySelectorProps {
  value: RoutingStrategy;
  disabled?: boolean;
  onChange: (next: RoutingStrategy) => void;
}

interface StrategyOption {
  id: RoutingStrategy;
  label: string;
  subtitle: string;
  Icon: typeof Zap;
}

const STRATEGY_OPTIONS: readonly StrategyOption[] = [
  {
    id: "fastest",
    label: "En Hızlı",
    subtitle: "Toplam süre öncelikli",
    Icon: Zap,
  },
  {
    id: "economical",
    label: "En Ekonomik",
    subtitle: "TL maliyet & düşük taper",
    Icon: Coins,
  },
  {
    id: "safe",
    label: "En Güvenli",
    subtitle: "Yüksek batarya tamponu",
    Icon: ShieldCheck,
  },
];

export function StrategySelector({
  value,
  disabled = false,
  onChange,
}: StrategySelectorProps): JSX.Element {
  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    if (disabled) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (index + delta + STRATEGY_OPTIONS.length) % STRATEGY_OPTIONS.length;
    onChange(STRATEGY_OPTIONS[nextIdx].id);
  };

  return (
    <div
      role="radiogroup"
      aria-label="Rotalama stratejisi seçici"
      className="grid gap-2 sm:grid-cols-3"
    >
      {STRATEGY_OPTIONS.map((opt, idx) => {
        const active = value === opt.id;
        const Icon = opt.Icon;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`flex min-h-[44px] items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-50 ${
              active
                ? "border-sky-600 bg-sky-600/10 font-bold text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                : "border-slate-300 bg-surface font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${active ? "text-sky-600 dark:text-sky-300" : "text-muted"}`}
              aria-hidden="true"
            />
            <span className="flex flex-col">
              <span>{opt.label}</span>
              <span className="text-[11px] font-normal text-muted">{opt.subtitle}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
