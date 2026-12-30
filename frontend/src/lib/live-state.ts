import type {
  Station,
  Vehicle,
  WsDeltaMessage,
  WsSnapshotMessage,
} from "../schemas/common";

export interface LiveDashboardState {
  tick: number;
  demoMode: boolean;
  vehicles: Vehicle[];
  stations: Station[];
  /** Sunucunun simülasyonu kendiliğinden kaç kez yeniden başlattığı. */
  restarts?: number;
}

export function applySnapshot(
  message: WsSnapshotMessage,
  previous?: LiveDashboardState,
): LiveDashboardState {
  const restarts = (previous?.restarts ?? 0) + (message.auto_restarted ? 1 : 0);
  return {
    tick: message.tick,
    demoMode: message.demo_mode,
    vehicles: message.vehicles,
    stations: message.stations,
    ...(restarts > 0 ? { restarts } : {}),
  };
}

export function applyDelta(
  previous: LiveDashboardState,
  delta: WsDeltaMessage,
): LiveDashboardState {
  if (delta.vehicles.length === 0 && delta.stations.length === 0) {
    return { ...previous, tick: delta.tick };
  }

  const vehicleUpdates = new Map<string, Vehicle>(
    delta.vehicles.map((item) => [item.id, item]),
  );
  const stationUpdates = new Map<string, Station>(
    delta.stations.map((item) => [item.id, item]),
  );

  const nextVehicles = previous.vehicles.map(
    (item) => vehicleUpdates.get(item.id) ?? item,
  );
  const nextStations = previous.stations.map(
    (item) => stationUpdates.get(item.id) ?? item,
  );

  return {
    ...previous,
    tick: delta.tick,
    vehicles: nextVehicles,
    stations: nextStations,
  };
}

export interface RafBatcher<T> {
  push: (item: T) => void;
  cancel: () => void;
}

export function createRafBatcher<T>(onFlush: (items: T[]) => void): RafBatcher<T> {
  let queue: T[] = [];
  let frameId: number | null = null;

  const flush = (): void => {
    frameId = null;
    if (queue.length === 0) {
      return;
    }
    const batch = queue;
    queue = [];
    onFlush(batch);
  };

  return {
    push(item: T): void {
      queue.push(item);
      if (frameId === null) {
        frameId = window.requestAnimationFrame(flush);
      }
    },
    cancel(): void {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      queue = [];
    },
  };
}
