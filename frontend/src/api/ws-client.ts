import { createRafBatcher } from "../lib/live-state";
import {
  WsDeltaMessageSchema,
  WsServerMessageSchema,
  type Scenario,
  type WsDeltaMessage,
  type WsServerMessage,
} from "../schemas/common";

export type ConnectionState = "connecting" | "live" | "offline" | "error";

export interface LiveStreamCallbacks {
  onBatch: (messages: WsServerMessage[]) => void;
  onStatusChange: (status: ConnectionState) => void;
}

function attachSocketHandlers(
  socket: WebSocket,
  callbacks: LiveStreamCallbacks,
  pushMessage: (msg: WsServerMessage) => void,
  isClosed: () => boolean,
): void {
  socket.onopen = (): void => {
    if (!isClosed()) callbacks.onStatusChange("live");
  };
  socket.onmessage = (event: MessageEvent<unknown>): void => {
    if (isClosed() || typeof event.data !== "string") return;
    try {
      const parsed = WsServerMessageSchema.safeParse(JSON.parse(event.data));
      if (!parsed.success) {
        callbacks.onStatusChange("error");
        return;
      }
      pushMessage(parsed.data);
    } catch {
      callbacks.onStatusChange("error");
    }
  };
  socket.onerror = (): void => {
    if (!isClosed()) callbacks.onStatusChange("offline");
  };
  socket.onclose = (): void => {
    if (!isClosed()) callbacks.onStatusChange("offline");
  };
}

export function connectLiveStream(callbacks: LiveStreamCallbacks): () => void {
  const batcher = createRafBatcher<WsServerMessage>(callbacks.onBatch);
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  let closed = false;
  let socket: WebSocket | null = null;

  try {
    socket = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
  } catch {
    callbacks.onStatusChange("offline");
    return () => batcher.cancel();
  }

  attachSocketHandlers(socket, callbacks, batcher.push, () => closed);

  return () => {
    closed = true;
    batcher.cancel();
    if (socket && socket.readyState <= WebSocket.OPEN) {
      socket.close();
    }
  };
}

export async function postScenarioTrigger(scenario: Scenario): Promise<WsDeltaMessage> {
  const response = await fetch("/api/scenarios/trigger", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(scenario),
  });
  if (!response.ok) {
    throw new Error(`Senaryo isteği başarısız (${response.status})`);
  }
  const raw: unknown = await response.json();
  return WsDeltaMessageSchema.parse(raw);
}
