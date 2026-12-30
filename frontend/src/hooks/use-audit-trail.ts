import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchAuditEvents } from "../api/audit-client";
import type { AuditCategory, AuditEventRecord } from "../schemas/audit";
import { errorText } from "../lib/labels";

export type AuditPanelViewState = "loading" | "empty" | "error" | "ready";

export interface AuditTrail {
  events: readonly AuditEventRecord[];
  chronological: AuditEventRecord[];
  viewState: AuditPanelViewState;
  refreshing: boolean;
  error: string | null;
  replayIndex: number;
  setReplayIndex: (idx: number) => void;
  reload: () => Promise<void>;
}

export function useAuditTrail(
  vehicleId: string | null,
  category: AuditCategory | null,
  refreshSignal: string,
  autoFetch: boolean,
  initialEvents?: readonly AuditEventRecord[],
): AuditTrail {
  const [events, setEvents] = useState<readonly AuditEventRecord[]>(initialEvents ?? []);
  const [viewState, setViewState] = useState<AuditPanelViewState>(
    initialEvents?.length ? "ready" : autoFetch ? "loading" : "empty",
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  // null: en son olayı izle. Kimlik saklandığı için yenilemede seçim kaybolmaz.
  const [pinnedId, setPinnedId] = useState<number | null>(null);
  const requestId = useRef<number>(0);

  const chronological = useMemo(() => [...events].sort((a, b) => a.id - b.id), [events]);

  useEffect(() => {
    if (initialEvents === undefined) return;
    setEvents(initialEvents);
    setPinnedId(null);
    setViewState(initialEvents.length > 0 ? "ready" : "empty");
  }, [initialEvents]);

  const reload = useCallback(async (): Promise<void> => {
    const mine = ++requestId.current;
    setRefreshing(true);
    setError(null);
    setViewState((prev) => (prev === "ready" ? prev : "loading"));
    try {
      const res = await fetchAuditEvents({ vehicleId, category, limit: 50 });
      if (mine !== requestId.current) return;
      setEvents(res.events);
      setViewState(res.events.length === 0 ? "empty" : "ready");
    } catch (err) {
      if (mine !== requestId.current) return;
      setError(errorText(err, "Karar geçmişi yüklenemedi."));
      setViewState("error");
    } finally {
      if (mine === requestId.current) setRefreshing(false);
    }
  }, [vehicleId, category]);

  useEffect(() => {
    if (autoFetch) void reload();
  }, [autoFetch, refreshSignal, reload]);

  const last = Math.max(0, chronological.length - 1);
  const pinned = chronological.findIndex((e) => e.id === pinnedId);

  return {
    events,
    chronological,
    viewState,
    refreshing,
    error,
    replayIndex: pinned >= 0 ? pinned : last,
    setReplayIndex: (idx) =>
      setPinnedId(idx >= last ? null : (chronological[idx]?.id ?? null)),
    reload,
  };
}
