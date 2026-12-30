import { useCallback, useEffect, useState } from "react";
import { applyDelta, applySnapshot, type LiveDashboardState } from "../lib/live-state";
import {
  WsSnapshotMessageSchema,
  type WsDeltaMessage,
  type WsServerMessage,
  type WsSnapshotMessage,
} from "../schemas/common";
import { connectLiveStream, type ConnectionState } from "../api/ws-client";

export type ViewState = "loading" | "empty" | "error" | "ready";

const DEFAULT_DATA: LiveDashboardState = {
  tick: 0,
  demoMode: true,
  vehicles: [],
  stations: [],
};
const SCHEMA_ERROR = "Veri akışı şema doğrulamasından geçemedi.";
const CONNECTION_ERROR =
  "Sunucuya bağlanılamadı. Servisin çalıştığından emin olup tekrar deneyin.";

function stateOf(snap: WsSnapshotMessage): ViewState {
  return snap.vehicles.length === 0 && snap.stations.length === 0 ? "empty" : "ready";
}

export interface LiveDashboard {
  viewState: ViewState;
  data: LiveDashboardState;
  connState: ConnectionState;
  errorDetail: string;
  reconnect: () => void;
  applyDeltaMsg: (delta: WsDeltaMessage) => void;
  applySnapshotMsg: (snap: WsSnapshotMessage) => void;
}

export function useLiveDashboard(
  initialState: ViewState,
  initialData: LiveDashboardState | undefined,
  enabled: boolean,
): LiveDashboard {
  const [viewState, setViewState] = useState<ViewState>(initialState);
  const [data, setData] = useState<LiveDashboardState>(initialData ?? DEFAULT_DATA);
  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [errorDetail, setErrorDetail] = useState<string>(SCHEMA_ERROR);
  const [attempt, setAttempt] = useState<number>(0);

  const applyDeltaMsg = useCallback((delta: WsDeltaMessage): void => {
    setData((prev) => applyDelta(prev, delta));
  }, []);
  const applySnapshotMsg = useCallback((snap: WsSnapshotMessage): void => {
    setData((prev) => applySnapshot(snap, prev));
  }, []);

  const fail = useCallback((detail: string): void => {
    setErrorDetail(detail);
    setViewState("error");
  }, []);

  const handleBatch = useCallback(
    (messages: WsServerMessage[]): void => {
      for (const msg of messages) {
        if (msg.type === "error") return fail(msg.detail);
        if (msg.type === "snapshot") {
          setData((prev) => applySnapshot(msg, prev));
          setViewState(stateOf(msg));
        } else {
          applyDeltaMsg(msg);
        }
      }
    },
    [applyDeltaMsg, fail],
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let streamed = false;
    const stopWs = connectLiveStream({
      onBatch: (messages) => {
        streamed = true;
        handleBatch(messages);
      },
      onStatusChange: (st) => {
        if (!active) return;
        setConnState(st);
        if (st === "error") fail(SCHEMA_ERROR);
      },
    });
    fetch("/api/state")
      .then((res) => {
        if (!res.ok) throw new Error(CONNECTION_ERROR);
        return res.json() as Promise<unknown>;
      })
      .then((raw) => {
        if (!active || streamed) return;
        const parsed = WsSnapshotMessageSchema.safeParse(raw);
        if (!parsed.success) return fail(SCHEMA_ERROR);
        setData((prev) => applySnapshot(parsed.data, prev));
        setViewState(stateOf(parsed.data));
      })
      .catch(() => {
        if (!active || streamed) return;
        setErrorDetail(CONNECTION_ERROR);
        setViewState((prev) => (prev === "loading" ? "error" : prev));
      });
    return () => {
      active = false;
      stopWs();
    };
  }, [enabled, attempt, handleBatch, fail]);

  // Kopan bağlantıyı artan aralıklarla kendiliğinden yeniden dener.
  useEffect(() => {
    if (!enabled || connState !== "offline") return;
    const delay = Math.min(30000, 5000 * (attempt + 1));
    const timer = window.setTimeout(() => setAttempt((n) => n + 1), delay);
    return () => window.clearTimeout(timer);
  }, [enabled, connState, attempt]);

  const reconnect = useCallback((): void => {
    setConnState("connecting");
    setViewState((prev) => (prev === "ready" ? prev : "loading"));
    setAttempt((n) => n + 1);
  }, []);

  return {
    viewState,
    data,
    connState,
    errorDetail,
    reconnect,
    applyDeltaMsg,
    applySnapshotMsg,
  };
}
