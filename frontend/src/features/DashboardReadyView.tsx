import { Suspense, lazy } from "react";
import { MapRouteLegend } from "../components/MapRouteLegend";
import { StatusBadge } from "../components/StatusBadge";
import { VehicleCard } from "../components/VehicleCard";
import { buildFallbackWaypoints } from "../lib/agent-client";
import type { LiveDashboardState } from "../lib/live-state";
import type { Scenario, WsDeltaMessage, WsSnapshotMessage } from "../lib/schemas";
import { useExplainableReplan } from "../lib/use-explainable-replan";
import { AuditTimelinePanel } from "./AuditTimelinePanel";
import { GuidedDemoPanel } from "./GuidedDemoPanel";
import { ScenarioPanel } from "./ScenarioPanel";
import { TelemetryAnalyticsPanel } from "./TelemetryAnalyticsPanel";
import { XaiExplainPanel } from "./XaiExplainPanel";

const LazyLiveMap = lazy(() => import("../components/LiveMap"));

export interface DashboardReadyViewProps {
  data: LiveDashboardState;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
  onTriggerScenario: (scenario: Scenario) => Promise<void>;
  onApplyDelta?: (delta: WsDeltaMessage) => void;
  onApplySnapshot?: (snapshot: WsSnapshotMessage) => void;
  autoInitializePlan?: boolean;
}

export function DashboardReadyView({
  data,
  selectedVehicleId,
  onSelectVehicle,
  onTriggerScenario,
  onApplyDelta,
  onApplySnapshot,
  autoInitializePlan = false,
}: DashboardReadyViewProps): JSX.Element {
  const availCount = data.stations.filter((s) => s.status === "available").length;
  const occCount = data.stations.filter((s) => s.status === "occupied").length;
  const faultCount = data.stations.filter((s) => s.status === "faulted").length;

  const replan = useExplainableReplan({
    vehicles: data.vehicles,
    stations: data.stations,
    selectedVehicleId,
    autoInitialize: autoInitializePlan,
  });

  const activePlan = replan.activePlan;
  const recStationId = activePlan?.recommendation.recommended_station_id ?? null;
  const activeVeh = data.vehicles.find((v) => v.id === replan.activeVehicleId);
  const recStation = data.stations.find((s) => s.id === recStationId);
  const activeWaypoints =
    activePlan?.routePlan && activePlan.routePlan.waypoints.length >= 2
      ? activePlan.routePlan.waypoints
      : activePlan
        ? buildFallbackWaypoints(activeVeh, recStation)
        : [];

  return (
    <>
      <GuidedDemoPanel
        demoMode={data.demoMode}
        autoFetchPresets={autoInitializePlan}
        onRunComplete={(outcome) => {
          onApplySnapshot?.(outcome.snapshot);
          const targetVeh =
            outcome.snapshot.vehicles.find((v) => v.id === outcome.active_vehicle_id) ??
            outcome.snapshot.vehicles[0];
          if (targetVeh) {
            if (selectedVehicleId !== targetVeh.id) {
              onSelectVehicle(targetVeh.id);
            }
            replan.applyGuidedOutcome({
              vehicle: targetVeh,
              stations: outcome.snapshot.stations,
              initialRecommendation: outcome.initial_recommendation,
              replanResult: outcome.replan_result,
              latencyMs: Math.max(1, Math.round(outcome.elapsed_ms)),
            });
          }
        }}
      />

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

      <TelemetryAnalyticsPanel
        tick={data.tick}
        demoMode={data.demoMode}
        vehicles={data.vehicles}
        stations={data.stations}
        activeVehicleId={replan.activeVehicleId}
        strategy={replan.strategy}
        routePlan={activePlan?.routePlan ?? null}
        autoSyncBackend={autoInitializePlan}
        onApplyDelta={onApplyDelta}
        onApplySnapshot={onApplySnapshot}
      />

      {data.vehicles.length > 0 && data.stations.length >= 3 && (
        <XaiExplainPanel
          vehicles={data.vehicles}
          activeVehicleId={replan.activeVehicleId}
          strategy={replan.strategy}
          planState={replan.planState}
          activePlan={activePlan}
          anomalyAlert={replan.anomalyAlert}
          errorMessage={replan.errorMessage}
          onSelectVehicle={(vehId) => {
            replan.selectPlanVehicle(vehId);
            if (selectedVehicleId !== vehId) onSelectVehicle(vehId);
          }}
          onSelectStrategy={(next) => void replan.selectStrategy(next)}
          onManualReplan={() => void replan.requestManualReplan()}
        />
      )}

      {data.stations.length > 0 && (
        <div className="space-y-2">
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
              previousWaypoints={activePlan?.previousWaypoints ?? []}
              activeWaypoints={activeWaypoints}
              recommendedStationId={recStationId}
              previousStationId={activePlan?.previousStationId ?? null}
            />
          </Suspense>
          <MapRouteLegend
            activeWaypoints={activeWaypoints}
            previousWaypoints={activePlan?.previousWaypoints ?? []}
            stations={data.stations}
            recommendedStationId={recStationId}
            previousStationId={activePlan?.previousStationId ?? null}
          />
        </div>
      )}

      {data.demoMode && data.vehicles.length > 0 && data.stations.length > 0 && (
        <ScenarioPanel
          vehicles={data.vehicles}
          stations={data.stations}
          onTrigger={onTriggerScenario}
        />
      )}

      <AuditTimelinePanel
        vehicles={data.vehicles}
        activeVehicleId={replan.activeVehicleId}
        refreshSignal={`${data.tick}:${activePlan?.recommendation.id ?? "none"}`}
        autoFetch={autoInitializePlan}
      />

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
