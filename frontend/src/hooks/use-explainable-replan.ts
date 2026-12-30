import { useCallback, useEffect, useRef, useState } from "react";
import {
  detectLiveAnomaly,
  mapRecommendToPlan,
  mapReplanToPlan,
  recommendFor,
  replanFor,
  toPreviousPlanSnapshot,
  type ActiveExplainPlan,
} from "../api/agent-client";
import type {
  AgentEventType,
  AgentRecommendResponse,
  AgentReplanResponse,
} from "../schemas/agent";
import type { RoutingStrategy, Station, Vehicle } from "../schemas/common";
import { elapsedSince, usePlanRunner, type PlanUiState } from "./use-plan-runner";

export type { PlanUiState };

export interface UseExplainableReplanOptions {
  vehicles: Vehicle[];
  stations: Station[];
  selectedVehicleId: string | null;
  autoInitialize: boolean;
  restarts?: number;
}

export interface GuidedOutcomeParams {
  vehicle: Vehicle;
  stations: Station[];
  initialRecommendation: AgentRecommendResponse;
  replanResult: AgentReplanResponse | null;
  latencyMs: number;
}

export interface ExplainableReplanController {
  activeVehicleId: string;
  strategy: RoutingStrategy;
  planState: PlanUiState;
  activePlan: ActiveExplainPlan | null;
  anomalyAlert: string | null;
  errorMessage: string | null;
  selectStrategy: (next: RoutingStrategy) => Promise<void>;
  requestManualReplan: () => Promise<void>;
  selectPlanVehicle: (vehicleId: string) => void;
  applyGuidedOutcome: (params: GuidedOutcomeParams) => void;
  /** Demo veya sıfırlama sürerken ara güncellemelerin planı tetiklemesini önler. */
  setSuspended: (suspended: boolean) => void;
  resetPlan: () => void;
}

export function useExplainableReplan({
  vehicles,
  stations,
  selectedVehicleId,
  autoInitialize,
  restarts = 0,
}: UseExplainableReplanOptions): ExplainableReplanController {
  const seenRestartsRef = useRef<number>(restarts);
  const [internalVehicleId, setInternalVehicleId] = useState<string>("");
  const [strategy, setStrategy] = useState<RoutingStrategy>("fastest");
  const [suspended, setSuspendedState] = useState<boolean>(false);
  const suspendedRef = useRef<boolean>(false);
  const handledSignatureRef = useRef<string>("");
  const { planState, activePlan, anomalyAlert, errorMessage, isBusy, run, replace } =
    usePlanRunner();

  const activeVehicleId =
    selectedVehicleId ?? (internalVehicleId || (vehicles[0]?.id ?? ""));

  const setSuspended = useCallback((next: boolean): void => {
    suspendedRef.current = next;
    setSuspendedState(next);
  }, []);

  const runInitialPlan = useCallback(
    async (vehId: string, strat: RoutingStrategy): Promise<void> => {
      const veh = vehicles.find((v) => v.id === vehId);
      if (!veh) return;
      await run(async (t0) => {
        const res = await recommendFor(veh.id, strat);
        return {
          plan: mapRecommendToPlan(res, veh, stations, elapsedSince(t0)),
          alert: null,
        };
      }, "Öneri hesaplanamadı");
    },
    [vehicles, stations, run],
  );

  const executeReplan = useCallback(
    async (
      next: RoutingStrategy,
      eventType: AgentEventType,
      auto: boolean,
    ): Promise<void> => {
      const veh = vehicles.find((v) => v.id === activeVehicleId);
      if (!veh) return;
      const prev =
        activePlan?.vehicleId === veh.id
          ? toPreviousPlanSnapshot(activePlan, veh, stations)
          : null;
      await run(async (t0) => {
        const res = await replanFor(veh.id, next, eventType, prev);
        const ms = elapsedSince(t0);
        return {
          plan: mapReplanToPlan(res, veh, stations, prev?.station_id ?? null, ms),
          alert: auto ? `Anomali algılandı, rota ${ms} ms içinde yenilendi.` : null,
        };
      }, "Yeniden planlama başarısız");
    },
    [activePlan, activeVehicleId, stations, vehicles, run],
  );

  const resetPlan = useCallback((): void => {
    handledSignatureRef.current = "";
    replace(null);
  }, [replace]);

  useEffect(() => {
    if (!autoInitialize || suspended || !activeVehicleId || stations.length < 3) return;
    const switched = activePlan !== null && activePlan.vehicleId !== activeVehicleId;
    if (planState === "idle" || (switched && planState === "ready")) {
      void runInitialPlan(activeVehicleId, strategy);
    }
  }, [
    autoInitialize,
    suspended,
    activeVehicleId,
    stations.length,
    planState,
    activePlan,
    strategy,
    runInitialPlan,
  ]);

  useEffect(() => {
    if (seenRestartsRef.current !== restarts) {
      // Sunucu simülasyonu yeniden başlattı; eski yolculuğun planı atılır.
      seenRestartsRef.current = restarts;
      resetPlan();
      return;
    }
    if (!activePlan || planState !== "ready" || suspended || isBusy()) return;
    if (suspendedRef.current || activePlan.vehicleId !== activeVehicleId) return;
    const veh = vehicles.find((v) => v.id === activePlan.vehicleId);
    const anomaly = detectLiveAnomaly(activePlan, veh, stations);
    if (!anomaly || handledSignatureRef.current === anomaly.signature) return;
    handledSignatureRef.current = anomaly.signature;
    void executeReplan(strategy, anomaly.eventType, true);
  }, [
    restarts,
    resetPlan,
    activePlan,
    activeVehicleId,
    planState,
    suspended,
    isBusy,
    vehicles,
    stations,
    strategy,
    executeReplan,
  ]);

  const selectStrategy = async (next: RoutingStrategy): Promise<void> => {
    setStrategy(next);
    if (activePlan) await executeReplan(next, "manual_replan", false);
    else if (activeVehicleId) await runInitialPlan(activeVehicleId, next);
  };

  const requestManualReplan = async (): Promise<void> => {
    if (activePlan && activePlan.vehicleId !== activeVehicleId) {
      await runInitialPlan(activeVehicleId, strategy);
      return;
    }
    await executeReplan(strategy, "manual_replan", false);
  };

  const selectPlanVehicle = (vehId: string): void => {
    setInternalVehicleId(vehId);
    if (autoInitialize && vehId !== activePlan?.vehicleId) {
      replace(null);
      void runInitialPlan(vehId, strategy);
    }
  };

  const applyGuidedOutcome = useCallback(
    ({
      vehicle,
      stations: snap,
      initialRecommendation,
      replanResult,
      latencyMs,
    }: GuidedOutcomeParams): void => {
      const plan = replanResult
        ? mapReplanToPlan(
            replanResult,
            vehicle,
            snap,
            initialRecommendation.recommendation.recommended_station_id,
            latencyMs,
          )
        : mapRecommendToPlan(initialRecommendation, vehicle, snap, latencyMs);
      handledSignatureRef.current =
        detectLiveAnomaly(plan, vehicle, snap)?.signature ?? "";
      setInternalVehicleId(vehicle.id);
      setStrategy(plan.strategy);
      replace({
        plan,
        alert: replanResult
          ? `Senaryo uygulandı, rota ${latencyMs} ms içinde yenilendi.`
          : null,
      });
    },
    [replace],
  );

  return {
    activeVehicleId,
    strategy,
    planState,
    activePlan,
    anomalyAlert,
    errorMessage,
    selectStrategy,
    requestManualReplan,
    selectPlanVehicle,
    applyGuidedOutcome,
    setSuspended,
    resetPlan,
  };
}
