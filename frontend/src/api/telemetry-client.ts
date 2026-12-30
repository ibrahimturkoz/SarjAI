import type { RoutingStrategy } from "../schemas/common";
import {
  SimulationControlRequestSchema,
  SimulationControlResponseSchema,
  SimulationControlStateSchema,
  VehicleTelemetryProfileSchema,
  type SimulationControlRequest,
  type SimulationControlResponse,
  type SimulationControlState,
  type VehicleTelemetryProfile,
} from "../schemas/telemetry";

export async function fetchSimulationControl(): Promise<SimulationControlState> {
  const response = await fetch("/api/simulation/control");
  if (!response.ok) {
    throw new Error(`Simülasyon kontrol durumu alınamadı (${response.status})`);
  }
  const raw: unknown = await response.json();
  return SimulationControlStateSchema.parse(raw);
}

export async function postSimulationControl(
  input: SimulationControlRequest,
): Promise<SimulationControlResponse> {
  const validated = SimulationControlRequestSchema.parse(input);
  const response = await fetch("/api/simulation/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validated),
  });
  if (!response.ok) {
    throw new Error(`Simülasyon kontrol komutu başarısız (${response.status})`);
  }
  const raw: unknown = await response.json();
  return SimulationControlResponseSchema.parse(raw);
}

export async function fetchVehicleTelemetryProfile(
  vehicleId: string,
  strategy: RoutingStrategy,
): Promise<VehicleTelemetryProfile> {
  const params = new URLSearchParams({
    strategy,
    target_soc: "95",
  });
  const response = await fetch(
    `/api/telemetry/profile/${encodeURIComponent(vehicleId)}?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Telemetri eğrisi alınamadı (${response.status})`);
  }
  const raw: unknown = await response.json();
  return VehicleTelemetryProfileSchema.parse(raw);
}
