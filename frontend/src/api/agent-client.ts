import {
  AgentRecommendRequestSchema,
  AgentRecommendResponseSchema,
  AgentReplanRequestSchema,
  AgentReplanResponseSchema,
  type AgentEventType,
  type AgentRecommendRequest,
  type AgentRecommendResponse,
  type AgentReplanRequest,
  type AgentReplanResponse,
  type PreviousPlanSnapshot,
  type ReasoningStep,
  type ReplanComparison,
  type ReplanTrigger,
  type ScoredStation,
  type ToolCallRecord,
} from "../schemas/agent";
import type {
  Recommendation,
  RoutePlanResponse,
  RouteWaypoint,
  RoutingStrategy,
  Station,
  Vehicle,
} from "../schemas/common";

export interface ActiveExplainPlan {
  vehicleId: string;
  strategy: RoutingStrategy;
  eventType: AgentEventType;
  recommendation: Recommendation;
  scoredCandidates: ScoredStation[];
  reasoningSteps: ReasoningStep[];
  toolCalls: ToolCallRecord[];
  routePlan: RoutePlanResponse | null;
  trigger: ReplanTrigger | null;
  comparison: ReplanComparison | null;
  previousWaypoints: RouteWaypoint[];
  previousStationId: string | null;
  baselineVehicleSoc: number;
  baselineStationQueue: number;
  latencyMs: number;
}

export function mapRecommendToPlan(
  res: AgentRecommendResponse,
  vehicle: Vehicle,
  stations: Station[],
  latencyMs: number,
): ActiveExplainPlan {
  const st = stations.find((s) => s.id === res.recommendation.recommended_station_id);
  return {
    vehicleId: vehicle.id,
    strategy: res.strategy,
    eventType: res.event_type,
    recommendation: res.recommendation,
    scoredCandidates: res.scored_candidates,
    reasoningSteps: res.reasoning_steps,
    toolCalls: res.tool_calls,
    routePlan: res.route_plan,
    trigger: null,
    comparison: null,
    previousWaypoints: [],
    previousStationId: null,
    baselineVehicleSoc: vehicle.battery_soc,
    baselineStationQueue: st?.queue_count ?? 0,
    latencyMs,
  };
}

export function mapReplanToPlan(
  res: AgentReplanResponse,
  vehicle: Vehicle,
  stations: Station[],
  prevStationId: string | null,
  latencyMs: number,
): ActiveExplainPlan {
  const st = stations.find((s) => s.id === res.recommendation.recommended_station_id);
  return {
    vehicleId: vehicle.id,
    strategy: res.strategy,
    eventType: res.event_type,
    recommendation: res.recommendation,
    scoredCandidates: res.scored_candidates,
    reasoningSteps: res.reasoning_steps,
    toolCalls: res.tool_calls,
    routePlan: res.route_plan,
    trigger: res.trigger,
    comparison: res.comparison,
    previousWaypoints: res.previous_waypoints,
    previousStationId: prevStationId,
    baselineVehicleSoc: vehicle.battery_soc,
    baselineStationQueue: st?.queue_count ?? 0,
    latencyMs,
  };
}

const REQUEST_DEFAULTS = {
  weather_condition: "clear",
  hour_of_day: 14,
  is_weekend: false,
  max_alternatives: 5,
  excluded_station_ids: [],
} as const;

export function recommendFor(
  vehicleId: string,
  strategy: RoutingStrategy,
): Promise<AgentRecommendResponse> {
  return postAgentRecommend({
    ...REQUEST_DEFAULTS,
    excluded_station_ids: [],
    vehicle_id: vehicleId,
    strategy,
    event_type: "manual_replan",
  });
}

export function replanFor(
  vehicleId: string,
  strategy: RoutingStrategy,
  eventType: AgentEventType,
  previous: PreviousPlanSnapshot | null,
): Promise<AgentReplanResponse> {
  return postAgentReplan({
    ...REQUEST_DEFAULTS,
    excluded_station_ids: [],
    vehicle_id: vehicleId,
    strategy,
    event_type: eventType,
    previous_plan: previous,
    force_replan: true,
  });
}

export function findWinner(plan: ActiveExplainPlan): ScoredStation {
  return (
    plan.scoredCandidates.find(
      (c) => c.station_id === plan.recommendation.recommended_station_id,
    ) ?? plan.scoredCandidates[0]
  );
}

export async function postAgentRecommend(
  input: AgentRecommendRequest,
): Promise<AgentRecommendResponse> {
  const validated = AgentRecommendRequestSchema.parse(input);
  const response = await fetch("/api/agent/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validated),
  });
  if (!response.ok) {
    throw new Error(`Ajan öneri isteği başarısız (${response.status})`);
  }
  const raw: unknown = await response.json();
  return AgentRecommendResponseSchema.parse(raw);
}

export async function postAgentReplan(
  input: AgentReplanRequest,
): Promise<AgentReplanResponse> {
  const validated = AgentReplanRequestSchema.parse(input);
  const response = await fetch("/api/agent/replan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validated),
  });
  if (!response.ok) {
    throw new Error(`Yeniden planlama isteği başarısız (${response.status})`);
  }
  const raw: unknown = await response.json();
  return AgentReplanResponseSchema.parse(raw);
}

export function buildFallbackWaypoints(
  vehicle: Vehicle | undefined,
  station: Station | undefined,
): RouteWaypoint[] {
  if (!vehicle || !station) return [];
  return [
    { lat: vehicle.lat, lon: vehicle.lon, label: vehicle.name, kind: "origin" },
    {
      lat: station.lat,
      lon: station.lon,
      label: station.name,
      kind: "charging_stop",
    },
    {
      lat: vehicle.destination_lat,
      lon: vehicle.destination_lon,
      label: "Varış Noktası",
      kind: "destination",
    },
  ];
}

export function toPreviousPlanSnapshot(
  plan: ActiveExplainPlan,
  vehicle: Vehicle | undefined,
  stations: Station[],
): PreviousPlanSnapshot {
  const winner = findWinner(plan);
  const targetStation = stations.find((s) => s.id === winner.station_id);
  const waypoints =
    plan.routePlan && plan.routePlan.waypoints.length >= 2
      ? plan.routePlan.waypoints
      : buildFallbackWaypoints(vehicle, targetStation);
  return {
    station_id: winner.station_id,
    station_name: winner.station_name,
    strategy: plan.strategy,
    total_minutes: winner.total_minutes,
    estimated_cost_tl: winner.estimated_cost_tl,
    arrival_soc_pct: winner.arrival_soc_pct,
    safety_score: winner.safety_score,
    expected_vehicle_soc_pct: plan.baselineVehicleSoc,
    waypoints,
  };
}

export function detectLiveAnomaly(
  plan: ActiveExplainPlan,
  vehicle: Vehicle | undefined,
  stations: Station[],
): { eventType: AgentEventType; signature: string } | null {
  if (!vehicle || vehicle.id !== plan.vehicleId) return null;
  const targetId = plan.recommendation.recommended_station_id;
  const targetStation = stations.find((s) => s.id === targetId);
  const allConnectorsFaulted =
    targetStation !== undefined &&
    targetStation.connectors.every((c) => c.status === "faulted");
  if (!targetStation || targetStation.status === "faulted" || allConnectorsFaulted) {
    return {
      eventType: "station_fault",
      signature: `fault:${vehicle.id}:${targetId}`,
    };
  }
  const crossedCritical = plan.baselineVehicleSoc > 20 && vehicle.battery_soc <= 20;
  const sharpDrop = plan.baselineVehicleSoc - vehicle.battery_soc >= 8;
  if (crossedCritical || sharpDrop) {
    return {
      eventType: "critical_battery",
      signature: `bat:${vehicle.id}:${Math.round(vehicle.battery_soc)}`,
    };
  }
  const queueJump =
    targetStation.queue_count >= 3 &&
    targetStation.queue_count >= plan.baselineStationQueue + 2;
  if (queueJump) {
    return {
      eventType: "high_congestion",
      signature: `cong:${targetId}:${targetStation.queue_count}`,
    };
  }
  return null;
}
