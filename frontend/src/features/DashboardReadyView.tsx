import { Suspense, lazy } from "react";
import { StatusBadge } from "../components/StatusBadge";
import { VehicleCard } from "../components/VehicleCard";
import type { LiveDashboardState } from "../lib/live-state";
import type { Scenario } from "../lib/schemas";
import { ScenarioPanel } from "./ScenarioPanel";

const LazyLiveMap = lazy(() => import("../components/LiveMap"));

export interface DashboardReadyViewProps {
  data: LiveDashboardState;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
  onTriggerScenario: (scenario: Scenario) => Promise<void>;
}

export function DashboardReadyView({
  data,
  selectedVehicleId,
  onSelectVehicle,
  onTriggerScenario,
}: DashboardReadyViewProps): JSX.Element {
  const availCount = data.stations.filter((s) => s.status === "available").length;
  const occCount = data.stations.filter((s) => s.status === "occupied").length;
  const faultCount = data.stations.filter((s) => s.status === "faulted").length;

  return (
    <>
      <section
        aria-label="İstasyon durum özeti"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-panel p-4 dark:border-slate-800"
      >
        <div>
          <h2 className="text-sm font-bold">Koridor İstasyon Özeti</h2>
          <p className="text-xs text-muted">
            Toplam {data.stations.length} istasyon · {data.vehicles.length} aktif araç
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <StatusBadge status="available" />
            <span>({availCount})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge status="occupied" />
            <span>({occCount})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge status="faulted" />
            <span>({faultCount})</span>
          </div>
        </div>
      </section>

      {data.stations.length > 0 && (
        <Suspense
          fallback={
            <div className="flex h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-panel text-sm text-muted dark:border-slate-800">
              Harita katmanı yükleniyor...
            </div>
          }
        >
          <LazyLiveMap
            stations={data.stations}
            vehicles={data.vehicles}
            selectedVehicleId={selectedVehicleId}
          />
        </Suspense>
      )}

      {data.demoMode && data.vehicles.length > 0 && data.stations.length > 0 && (
        <ScenarioPanel
          vehicles={data.vehicles}
          stations={data.stations}
          onTrigger={onTriggerScenario}
        />
      )}

      {data.vehicles.length > 0 && (
        <section aria-label="Araç durum kartları" className="space-y-3">
          <h2 className="text-base font-bold">Filo Araç Durumları</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.vehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                selected={selectedVehicleId === vehicle.id}
                onSelect={onSelectVehicle}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
