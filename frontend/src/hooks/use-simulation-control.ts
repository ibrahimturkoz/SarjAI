import { useCallback, useEffect, useState } from "react";
import { errorText } from "../lib/labels";
import type {
  RoutingStrategy,
  WsDeltaMessage,
  WsSnapshotMessage,
} from "../schemas/common";
import {
  fetchSimulationControl,
  fetchVehicleTelemetryProfile,
  postSimulationControl,
} from "../api/telemetry-client";
import type {
  SimulationControlRequest,
  SimulationControlState,
  SimulationSpeed,
  VehicleTelemetryProfile,
} from "../schemas/telemetry";

export interface UseSimulationControlOptions {
  tick: number;
  autoSyncBackend: boolean;
  onApplyDelta?: (delta: WsDeltaMessage) => void;
  onApplySnapshot?: (snapshot: WsSnapshotMessage) => void;
  onResetPhase?: (phase: "start" | "end") => void;
}

export interface SimulationControlController {
  control: SimulationControlState;
  busy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  togglePause: () => void;
  selectSpeed: (speed: SimulationSpeed) => void;
  singleStep: () => void;
  resetSeed: (seed: number) => void;
  syncControl: (next: SimulationControlState) => void;
}

function formatControlStatus(
  req: SimulationControlRequest,
  next: SimulationControlState,
): string {
  if (req.action === "pause") return "Simülasyon duraklatıldı.";
  if (req.action === "resume")
    return `Simülasyon ${next.speed_multiplier}x hızla devam ediyor.`;
  if (req.action === "set_speed")
    return `Hız ${next.speed_multiplier}x olarak ayarlandı.`;
  if (req.action === "step") return `Bir adım ilerletildi (adım ${next.tick}).`;
  return `Simülasyon ${next.seed} başlangıç değeriyle sıfırlandı.`;
}

export function useRemoteProfile(
  vehicleId: string | undefined,
  strategy: RoutingStrategy,
  enabled: boolean,
): VehicleTelemetryProfile | null {
  const [profile, setProfile] = useState<VehicleTelemetryProfile | null>(null);
  useEffect(() => {
    if (!enabled || !vehicleId) return;
    let active = true;
    fetchVehicleTelemetryProfile(vehicleId, strategy)
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled, vehicleId, strategy]);
  return profile?.vehicle_id === vehicleId && profile?.strategy === strategy
    ? profile
    : null;
}

export function useSimulationControl({
  tick,
  autoSyncBackend,
  onApplyDelta,
  onApplySnapshot,
  onResetPhase,
}: UseSimulationControlOptions): SimulationControlController {
  const [control, setControl] = useState<SimulationControlState>({
    paused: false,
    speed_multiplier: 1,
    tick,
    seed: 42,
  });
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!autoSyncBackend) return;
    let active = true;
    fetchSimulationControl()
      .then((res) => {
        if (active) setControl(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [autoSyncBackend]);

  const dispatch = async (req: SimulationControlRequest): Promise<void> => {
    const isReset = req.action === "reset";
    setBusy(true);
    setErrorMessage(null);
    if (isReset) onResetPhase?.("start");
    try {
      const res = await postSimulationControl(req);
      setControl(res.control);
      setStatusMessage(formatControlStatus(req, res.control));
      if (res.delta) onApplyDelta?.(res.delta);
      if (res.snapshot) onApplySnapshot?.(res.snapshot);
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(errorText(err, "Simülasyon komutu uygulanamadı."));
    } finally {
      if (isReset) onResetPhase?.("end");
      setBusy(false);
    }
  };

  const syncControl = useCallback((next: SimulationControlState): void => {
    setControl(next);
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  return {
    control: { ...control, tick },
    busy,
    statusMessage,
    errorMessage,
    togglePause: () => void dispatch({ action: control.paused ? "resume" : "pause" }),
    selectSpeed: (spd) => void dispatch({ action: "set_speed", speed_multiplier: spd }),
    singleStep: () => void dispatch({ action: "step" }),
    resetSeed: (seed) => void dispatch({ action: "reset", seed }),
    syncControl,
  };
}
