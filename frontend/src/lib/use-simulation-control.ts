import { useCallback, useEffect, useState } from "react";
import type {
  RoutingStrategy,
  Vehicle,
  WsDeltaMessage,
  WsSnapshotMessage,
} from "./schemas";
import {
  fetchSimulationControl,
  fetchVehicleTelemetryProfile,
  postSimulationControl,
} from "./telemetry-client";
import type {
  SimulationControlRequest,
  SimulationControlState,
  SimulationSpeed,
  VehicleTelemetryProfile,
} from "./telemetry-schemas";

export interface UseSimulationControlOptions {
  tick: number;
  activeVehicle: Vehicle | undefined;
  strategy: RoutingStrategy;
  autoSyncBackend: boolean;
  onApplyDelta?: (delta: WsDeltaMessage) => void;
  onApplySnapshot?: (snapshot: WsSnapshotMessage) => void;
}

export interface SimulationControlController {
  control: SimulationControlState;
  busy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  remoteProfile: VehicleTelemetryProfile | null;
  togglePause: () => void;
  selectSpeed: (speed: SimulationSpeed) => void;
  singleStep: () => void;
  resetSeed: (seed: number) => void;
}

function formatControlStatus(
  req: SimulationControlRequest,
  next: SimulationControlState,
): string {
  if (req.action === "pause") return "Simülasyon akışı duraklatıldı.";
  if (req.action === "resume") {
    return `Simülasyon akışı ${next.speed_multiplier}x hızla devam ediyor.`;
  }
  if (req.action === "set_speed") {
    return `Simülasyon hızı ${next.speed_multiplier}x olarak güncellendi.`;
  }
  if (req.action === "step") return `Tek adım ilerletildi (Adım #${next.tick}).`;
  return `Simülasyon Seed=${next.seed} ile başlangıç durumuna sıfırlandı.`;
}

export function useSimulationControl({
  tick,
  activeVehicle,
  strategy,
  autoSyncBackend,
  onApplyDelta,
  onApplySnapshot,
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
  const [remoteProfile, setRemoteProfile] = useState<VehicleTelemetryProfile | null>(
    null,
  );

  useEffect(() => {
    setControl((prev) => (prev.tick === tick ? prev : { ...prev, tick }));
  }, [tick]);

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

  useEffect(() => {
    if (!autoSyncBackend || !activeVehicle) return;
    let active = true;
    fetchVehicleTelemetryProfile(activeVehicle.id, strategy)
      .then((profile) => {
        if (active) setRemoteProfile(profile);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [autoSyncBackend, activeVehicle, strategy]);

  const dispatchControl = useCallback(
    async (req: SimulationControlRequest): Promise<void> => {
      setBusy(true);
      setErrorMessage(null);
      try {
        const res = await postSimulationControl(req);
        setControl(res.control);
        setStatusMessage(formatControlStatus(req, res.control));
        if (res.delta && onApplyDelta) onApplyDelta(res.delta);
        if (res.snapshot && onApplySnapshot) onApplySnapshot(res.snapshot);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Simülasyon kontrol komutu uygulanamadı.",
        );
      } finally {
        setBusy(false);
      }
    },
    [onApplyDelta, onApplySnapshot],
  );

  return {
    control,
    busy,
    statusMessage,
    errorMessage,
    remoteProfile,
    togglePause: () =>
      void dispatchControl({ action: control.paused ? "resume" : "pause" }),
    selectSpeed: (spd) =>
      void dispatchControl({ action: "set_speed", speed_multiplier: spd }),
    singleStep: () => void dispatchControl({ action: "step" }),
    resetSeed: (seed) => void dispatchControl({ action: "reset", seed }),
  };
}
