import { useState } from "react";
import { AppStateScreen, OfflineBanner, TopBar } from "./components/AppShell";
import { DashboardReadyView } from "./features/DashboardReadyView";
import type { LiveDashboardState } from "./lib/live-state";
import type { Scenario } from "./schemas/common";
import { useLiveDashboard, type ViewState } from "./hooks/use-live-dashboard";
import { useTheme } from "./hooks/use-theme";
import { postScenarioTrigger } from "./api/ws-client";

export type { ViewState };

export interface AppProps {
  initialState?: ViewState;
  initialData?: LiveDashboardState;
  autoConnect?: boolean;
  autoFetchHealth?: boolean;
}

export function App({
  initialState = "loading",
  initialData,
  autoConnect = true,
  autoFetchHealth,
}: AppProps): JSX.Element {
  const shouldConnect = autoFetchHealth ?? autoConnect;
  const live = useLiveDashboard(initialState, initialData, shouldConnect);
  const { darkMode, toggleTheme } = useTheme();
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  const handleTrigger = async (scenario: Scenario): Promise<void> => {
    live.applyDeltaMsg(await postScenarioTrigger(scenario));
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Ana içeriğe atla
      </a>
      <TopBar
        connState={live.connState}
        darkMode={darkMode}
        onToggleTheme={toggleTheme}
      />
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6"
      >
        {live.viewState === "ready" ? (
          <>
            {live.connState === "offline" && <OfflineBanner onRetry={live.reconnect} />}
            <DashboardReadyView
              data={live.data}
              selectedVehicleId={selectedVehicleId}
              onSelectVehicle={(id) =>
                setSelectedVehicleId((prev) => (prev === id ? null : id))
              }
              onTriggerScenario={handleTrigger}
              onApplyDelta={live.applyDeltaMsg}
              onApplySnapshot={live.applySnapshotMsg}
              autoInitializePlan={shouldConnect}
            />
          </>
        ) : (
          <AppStateScreen
            state={live.viewState}
            errorDetail={live.errorDetail}
            onRetry={live.reconnect}
          />
        )}
      </main>
      <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-xs text-muted sm:px-6">
        ŞarjAI v1.0 · İstanbul–Ankara koridoru · Tüm araç ve istasyon verileri simülasyon
        ile üretilmiştir.
      </footer>
    </div>
  );
}
