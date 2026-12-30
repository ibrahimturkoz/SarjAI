import type { KeyboardEvent, ReactNode } from "react";
import { Car, History, LayoutDashboard, LineChart, type LucideIcon } from "lucide-react";

import type { DashboardTab } from "../hooks/use-dashboard";

const TABS: readonly { id: DashboardTab; label: string; Icon: LucideIcon }[] = [
  { id: "overview", label: "Genel Bakış", Icon: LayoutDashboard },
  { id: "fleet", label: "Filo ve İstasyonlar", Icon: Car },
  { id: "analytics", label: "Analiz", Icon: LineChart },
  { id: "history", label: "Karar Geçmişi", Icon: History },
];

function nextIndex(key: string, idx: number): number | null {
  if (key === "ArrowRight") return (idx + 1) % TABS.length;
  if (key === "ArrowLeft") return (idx - 1 + TABS.length) % TABS.length;
  if (key === "Home") return 0;
  if (key === "End") return TABS.length - 1;
  return null;
}

export function DashboardTabs({
  active,
  onChange,
}: {
  active: DashboardTab;
  onChange: (tab: DashboardTab) => void;
}): JSX.Element {
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number): void => {
    const next = nextIndex(e.key, idx);
    if (next === null) return;
    e.preventDefault();
    onChange(TABS[next].id);
    document.getElementById(`tab-${TABS[next].id}`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Panel bölümleri"
      className="grid grid-cols-2 gap-1 rounded-xl md:flex border border-line bg-panel p-1 shadow-card md:w-fit"
    >
      {TABS.map(({ id, label, Icon }, idx) => (
        <button
          key={id}
          id={`tab-${id}`}
          type="button"
          role="tab"
          aria-selected={active === id}
          aria-controls={`panel-${id}`}
          tabIndex={active === id ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(e) => onKeyDown(e, idx)}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-sm md:whitespace-nowrap md:px-3.5 font-medium transition-colors ${
            active === id
              ? "bg-accent-soft text-accent"
              : "text-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({
  id,
  active,
  keepMounted = false,
  children,
}: {
  id: DashboardTab;
  active: DashboardTab;
  keepMounted?: boolean;
  children: ReactNode;
}): JSX.Element {
  const visible = id === active;
  return (
    <div
      id={`panel-${id}`}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      hidden={!visible}
      className="space-y-4"
    >
      {(visible || keepMounted) && children}
    </div>
  );
}
