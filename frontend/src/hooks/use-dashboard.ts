import { useMemo, useState } from "react";
import {
  buildFallbackWaypoints,
  findWinner,
  type ActiveExplainPlan,
} from "../api/agent-client";
import type { ScoredStation } from "../schemas/agent";
import type { GuidedDemoRunResponse } from "../schemas/demo";
import type { LiveDashboardState } from "../lib/live-state";
import type {
  RoutePlanResponse,
  RouteWaypoint,
  Scenario,
  WsDeltaMessage,
  WsSnapshotMessage,
} from "../schemas/common";
import {
  useExplainableReplan,
  type ExplainableReplanController,
} from "./use-explainable-replan";
import {
  useSimulationControl,
  type SimulationControlController,
} from "./use-simulation-control";

export type DashboardTab = "overview" | "fleet" | "analytics" | "history";

export interface MapFocus {
  lat: number;
  lon: number;
  seq: number;
  stationId?: string;
}

export interface DashboardReadyViewProps {
  data: LiveDashboardState;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string) => void;
  onTriggerScenario: (scenario: Scenario) => Promise<void>;
  onApplyDelta?: (delta: WsDeltaMessage) => void;
  onApplySnapshot?: (snapshot: WsSnapshotMessage) => void;
  autoInitializePlan?: boolean;
}

const NO_ROUTE: RouteWaypoint[] = [];

export interface DashboardController {
  tab: DashboardTab;
  setTab: (tab: DashboardTab) => void;
  focus: MapFocus | null;
  replan: ExplainableReplanController;
  sim: SimulationControlController;
  plan: ActiveExplainPlan | null;
  stop: ScoredStation | null;
  route: RoutePlanResponse | null;
  waypoints: RouteWaypoint[];
  auditSignal: string;
  selectVehicle: (id: string) => void;
  showOnMap: (at: { lat: number; lon: number }, stationId?: string) => void;
  applyDemo: (outcome: GuidedDemoRunResponse) => void;
  triggerScenario: (scenario: Scenario) => Promise<void>;
}

export function useDashboard(props: DashboardReadyViewProps): DashboardController {
  const { data, selectedVehicleId, onSelectVehicle, autoInitializePlan = false } = props;
  const [tab, setTab] = useState<DashboardTab>("overview");
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [eventCount, setEventCount] = useState<number>(0);
  const bump = (): void => setEventCount((n) => n + 1);

  const replan = useExplainableReplan({
    vehicles: data.vehicles,
    stations: data.stations,
    selectedVehicleId,
    autoInitialize: autoInitializePlan,
    restarts: data.restarts,
  });
  const sim = useSimulationControl({
    tick: data.tick,
    autoSyncBackend: autoInitializePlan,
    onApplyDelta: props.onApplyDelta,
    onApplySnapshot: (snap) => {
      props.onApplySnapshot?.(snap);
      replan.resetPlan();
      bump();
    },
    onResetPhase: (phase) => replan.setSuspended(phase === "start"),
  });

  const plan = replan.activePlan;
  const stop = plan ? findWinner(plan) : null;
  const route = plan?.routePlan ?? null;
  const vehicle = data.vehicles.find((v) => v.id === replan.activeVehicleId);
  const station = data.stations.find((s) => s.id === stop?.station_id);
  const needsFallback = plan !== null && (route?.waypoints.length ?? 0) < 2;
  const fallback = useMemo(
    () => (needsFallback ? buildFallbackWaypoints(vehicle, station) : NO_ROUTE),
    [needsFallback, vehicle, station],
  );

  const selectVehicle = (id: string): void => {
    replan.selectPlanVehicle(id);
    if (selectedVehicleId !== id) onSelectVehicle(id);
  };

  const showOnMap = (at: { lat: number; lon: number }, stationId?: string): void => {
    setFocus((prev) => ({
      lat: at.lat,
      lon: at.lon,
      seq: (prev?.seq ?? 0) + 1,
      stationId,
    }));
    setTab("overview");
    window.requestAnimationFrame(() =>
      document.getElementById("live-map-panel")?.scrollIntoView?.({ block: "start" }),
    );
  };

  const applyDemo = (outcome: GuidedDemoRunResponse): void => {
    props.onApplySnapshot?.(outcome.snapshot);
    sim.syncControl(outcome.telemetry_profile.control);
    bump();
    const { vehicles, stations } = outcome.snapshot;
    const target =
      vehicles.find((v) => v.id === outcome.active_vehicle_id) ?? vehicles[0];
    if (!target) return;
    if (selectedVehicleId !== target.id) onSelectVehicle(target.id);
    replan.applyGuidedOutcome({
      vehicle: target,
      stations,
      initialRecommendation: outcome.initial_recommendation,
      replanResult: outcome.replan_result,
      latencyMs: Math.max(1, Math.round(outcome.elapsed_ms)),
    });
  };

  const triggerScenario = async (scenario: Scenario): Promise<void> => {
    await props.onTriggerScenario(scenario);
    bump();
  };

  return {
    tab,
    setTab,
    focus,
    replan,
    sim,
    plan,
    stop,
    route,
    waypoints: needsFallback ? fallback : (route?.waypoints ?? NO_ROUTE),
    auditSignal: `${eventCount}:${plan?.recommendation.id}:${plan?.recommendation.created_at}`,
    selectVehicle,
    showOnMap,
    applyDemo,
    triggerScenario,
  };
}
