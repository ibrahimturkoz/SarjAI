import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BatteryCharging,
  Loader2,
  Moon,
  Radio,
  Sun,
  WifiOff,
} from "lucide-react";
import { DashboardReadyView } from "./features/DashboardReadyView";
import { applyDelta, applySnapshot, type LiveDashboardState } from "./lib/live-state";
import {
  WsSnapshotMessageSchema,
  type Scenario,
  type WsServerMessage,
} from "./lib/schemas";
import {
  connectLiveStream,
  postScenarioTrigger,
  type ConnectionState,
} from "./lib/ws-client";

export type ViewState = "loading" | "empty" | "error" | "ready";

export interface AppProps {
  initialState?: ViewState;
  initialData?: LiveDashboardState;
  autoConnect?: boolean;
  autoFetchHealth?: boolean;
}

const DEFAULT_DATA: LiveDashboardState = {
  tick: 0,
  demoMode: true,
  vehicles: [],
  stations: [],
};

interface TopBarProps {
  tick: number;
  connState: ConnectionState;
  darkMode: boolean;
  onToggleTheme: () => void;
}

function TopBar({ tick, connState, darkMode, onToggleTheme }: TopBarProps): JSX.Element {
  return (
    <header className="border-b border-slate-200 bg-panel px-4 py-3 dark:border-slate-800">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BatteryCharging className="h-6 w-6 text-accent" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-bold tracking-tight">ŞarjAI</h1>
            <p className="text-xs text-muted">
              Canlı Menzil ve Şarj Rotalama Dashboard · Adım #{tick}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold dark:border-slate-700">
            {connState === "live" ? (
              <Radio className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            )}
            <span>{connState === "live" ? "Canlı WS" : "Yerel / Beklemede"}</span>
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{darkMode ? "Açık" : "Koyu"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function App({
  initialState = "loading",
  initialData,
  autoConnect = true,
  autoFetchHealth,
}: AppProps): JSX.Element {
  const shouldConnect = autoFetchHealth !== undefined ? autoFetchHealth : autoConnect;
  const [viewState, setViewState] = useState<ViewState>(initialState);
  const [data, setData] = useState<LiveDashboardState>(initialData ?? DEFAULT_DATA);
  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [errorDetail, setErrorDetail] = useState<string>(
    "Veri akışı şema doğrulamasından geçemedi.",
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const handleBatch = useCallback((messages: WsServerMessage[]): void => {
    for (const msg of messages) {
      if (msg.type === "error") {
        setErrorDetail(msg.detail);
        setViewState("error");
        return;
      }
      if (msg.type === "snapshot") {
        setData(applySnapshot(msg));
        setViewState(
          msg.vehicles.length === 0 && msg.stations.length === 0 ? "empty" : "ready",
        );
      } else {
        setData((prev) => applyDelta(prev, msg));
      }
    }
  }, []);

  useEffect(() => {
    if (!shouldConnect) return;
    let active = true;
    const stopWs = connectLiveStream({
      onBatch: handleBatch,
      onStatusChange: (st) => {
        if (!active) return;
        setConnState(st);
        if (st === "error") setViewState("error");
      },
    });
    fetch("/api/state")
      .then((res) => res.json())
      .then((raw: unknown) => {
        if (!active) return;
        const parsed = WsSnapshotMessageSchema.safeParse(raw);
        if (!parsed.success) {
          setViewState("error");
          return;
        }
        setData(applySnapshot(parsed.data));
        setViewState(
          parsed.data.vehicles.length === 0 && parsed.data.stations.length === 0
            ? "empty"
            : "ready",
        );
      })
      .catch(() => {
        if (active) setViewState((prev) => (prev === "loading" ? "empty" : prev));
      });
    return () => {
      active = false;
      stopWs();
    };
  }, [shouldConnect, handleBatch]);

  const handleTrigger = async (scenario: Scenario): Promise<void> => {
    const delta = await postScenarioTrigger(scenario);
    setData((prev) => applyDelta(prev, delta));
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-sky-700 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Ana içeriğe atla
      </a>
      <TopBar
        tick={data.tick}
        connState={connState}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
      />
      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {viewState === "loading" && (
          <section
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-panel p-6 text-sm text-muted dark:border-slate-800"
          >
            <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
            <span>Sistem durumu kontrol ediliyor...</span>
          </section>
        )}
        {viewState === "empty" && (
          <section
            aria-live="polite"
            className="space-y-2 rounded-xl border border-slate-200 bg-panel p-6 dark:border-slate-800"
          >
            <p className="font-semibold">Henüz aktif simülasyon verisi yok</p>
            <p className="text-sm text-muted">
              Backend servisi başlatıldığında araç ve istasyon akışı burada görünecek.
            </p>
          </section>
        )}
        {viewState === "error" && (
          <section
            role="alert"
            className="flex items-center gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-900 dark:text-rose-200"
          >
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorDetail}</span>
          </section>
        )}
        {viewState === "ready" && (
          <DashboardReadyView
            data={data}
            selectedVehicleId={selectedVehicleId}
            onSelectVehicle={(id) =>
              setSelectedVehicleId((prev) => (prev === id ? null : id))
            }
            onTriggerScenario={handleTrigger}
            onApplyDelta={(delta) => setData((prev) => applyDelta(prev, delta))}
            onApplySnapshot={(snap) => setData(applySnapshot(snap))}
            autoInitializePlan={shouldConnect}
          />
        )}
      </main>
    </div>
  );
}
