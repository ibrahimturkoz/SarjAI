import { z } from "zod";

export const OperationalStatusSchema = z.enum(["available", "occupied", "faulted"]);
export type OperationalStatus = z.infer<typeof OperationalStatusSchema>;

export const ConnectorTypeSchema = z.enum(["CCS2", "CHAdeMO", "Type2"]);
export type ConnectorType = z.infer<typeof ConnectorTypeSchema>;

export const ScenarioTypeSchema = z.enum(["normal", "critical_battery", "station_fault"]);
export type ScenarioType = z.infer<typeof ScenarioTypeSchema>;

export const HealthResponseSchema = z
  .object({
    status: z.string().min(2).max(16),
    phase: z.string().min(1).max(32),
    demo_mode: z.boolean(),
  })
  .strict();
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ConnectorSchema = z
  .object({
    id: z.string().min(1).max(64),
    connector_type: ConnectorTypeSchema,
    max_power_kw: z.number().gt(0).lte(500),
    status: OperationalStatusSchema.default("available"),
  })
  .strict();
export type Connector = z.infer<typeof ConnectorSchema>;

export const StationSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(120),
    lat: z.number().gte(-90).lte(90),
    lon: z.number().gte(-180).lte(180),
    status: OperationalStatusSchema.default("available"),
    connectors: z.array(ConnectorSchema).min(1).max(32),
    queue_count: z.number().int().gte(0).lte(100).default(0),
    price_per_kwh: z.number().gte(0).lte(100),
  })
  .strict();
export type Station = z.infer<typeof StationSchema>;

export const VehicleSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(120),
    lat: z.number().gte(-90).lte(90),
    lon: z.number().gte(-180).lte(180),
    battery_soc: z.number().gte(0).lte(100),
    battery_capacity_kwh: z.number().gt(0).lte(300),
    speed_kmh: z.number().gte(0).lte(250),
    slope_pct: z.number().gte(-30).lte(30).default(0),
    ambient_temp_c: z.number().gte(-40).lte(60).default(20),
    destination_lat: z.number().gte(-90).lte(90),
    destination_lon: z.number().gte(-180).lte(180),
  })
  .strict();
export type Vehicle = z.infer<typeof VehicleSchema>;

export const ScenarioSchema = z
  .object({
    id: z.string().min(1).max(64),
    scenario_type: ScenarioTypeSchema,
    seed: z.number().int().gte(0).lte(2147483647).default(42),
    target_vehicle_id: z.string().min(1).max(64).nullable().optional(),
    target_station_id: z.string().min(1).max(64).nullable().optional(),
    battery_drop_to_soc: z.number().gte(0).lte(100).nullable().optional(),
  })
  .strict();
export type Scenario = z.infer<typeof ScenarioSchema>;

export const StationCandidateSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    station_name: z.string().min(1).max(120),
    travel_minutes: z.number().gte(0).lte(1440),
    wait_minutes: z.number().gte(0).lte(1440),
    charge_minutes: z.number().gte(0).lte(1440),
    total_minutes: z.number().gte(0).lte(4320),
    predicted_occupancy: z.number().gte(0).lte(1),
  })
  .strict();
export type StationCandidate = z.infer<typeof StationCandidateSchema>;

export const RecommendationSchema = z
  .object({
    id: z.string().min(1).max(64),
    vehicle_id: z.string().min(1).max(64),
    recommended_station_id: z.string().min(1).max(64),
    summary: z.string().min(1).max(280),
    rationale: z.array(z.string().min(1)).min(1).max(10),
    alternatives: z.array(StationCandidateSchema).min(2).max(10),
    confidence: z.number().gte(0).lte(1),
    is_fallback: z.boolean().default(true),
    created_at: z.string().datetime(),
  })
  .strict()
  .refine(
    (data) =>
      data.alternatives.some((item) => item.station_id === data.recommended_station_id),
    {
      message: "recommended_station_id must exist within alternatives",
      path: ["recommended_station_id"],
    },
  );
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const WsSnapshotMessageSchema = z
  .object({
    type: z.literal("snapshot"),
    tick: z.number().int().gte(0),
    demo_mode: z.boolean(),
    vehicles: z.array(VehicleSchema),
    stations: z.array(StationSchema),
    auto_restarted: z.boolean().optional(),
  })
  .strict();
export type WsSnapshotMessage = z.infer<typeof WsSnapshotMessageSchema>;

export const WsDeltaMessageSchema = z
  .object({
    type: z.literal("delta"),
    tick: z.number().int().gte(0),
    vehicles: z.array(VehicleSchema),
    stations: z.array(StationSchema),
  })
  .strict();
export type WsDeltaMessage = z.infer<typeof WsDeltaMessageSchema>;

export const WsErrorMessageSchema = z
  .object({
    type: z.literal("error"),
    detail: z.string().min(1).max(200),
  })
  .strict();
export type WsErrorMessage = z.infer<typeof WsErrorMessageSchema>;

export const WsServerMessageSchema = z.discriminatedUnion("type", [
  WsSnapshotMessageSchema,
  WsDeltaMessageSchema,
  WsErrorMessageSchema,
]);
export type WsServerMessage = z.infer<typeof WsServerMessageSchema>;

export const RangeEstimateSchema = z
  .object({
    v1_range_km: z.number().gte(0),
    v2_range_km: z.number().gte(0),
    safe_usable_range_km: z.number().gte(0),
    consumption_kwh_per_km: z.number().gt(0),
    can_reach_target: z.boolean().nullable(),
    arrival_soc_estimate: z.number().gte(0).lte(100).nullable(),
    confidence: z.number().gte(0).lte(1),
  })
  .strict();
export type RangeEstimate = z.infer<typeof RangeEstimateSchema>;

export const ChargingCurvePointSchema = z
  .object({
    soc_pct: z.number().gte(0).lte(100),
    power_kw: z.number().gt(0).lte(500),
    elapsed_minutes: z.number().gte(0),
  })
  .strict();
export type ChargingCurvePoint = z.infer<typeof ChargingCurvePointSchema>;

export const ChargingEstimateSchema = z
  .object({
    energy_added_kwh: z.number().gte(0),
    charging_minutes: z.number().gte(0),
    average_power_kw: z.number().gt(0),
    peak_power_kw: z.number().gt(0),
    taper_minutes_above_80: z.number().gte(0),
    recommended_exit_soc: z.number().gte(0).lte(100),
    estimated_cost_tl: z.number().gte(0),
    curve_points: z.array(ChargingCurvePointSchema).min(2),
    confidence: z.number().gte(0).lte(1),
  })
  .strict();
export type ChargingEstimate = z.infer<typeof ChargingEstimateSchema>;

export const OccupancyEstimateSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    predicted_occupancy: z.number().gte(0).lte(1),
    historical_baseline: z.number().gte(0).lte(1),
    estimated_wait_minutes: z.number().gte(0),
    load_label: z.enum(["low", "moderate", "high", "unavailable"]),
    confidence: z.number().gte(0).lte(1),
  })
  .strict();
export type OccupancyEstimate = z.infer<typeof OccupancyEstimateSchema>;

export const RoutingStrategySchema = z.enum(["fastest", "economical", "safe"]);
export type RoutingStrategy = z.infer<typeof RoutingStrategySchema>;

export const ChargingStopPlanSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    station_name: z.string().min(1).max(120),
    lat: z.number().gte(-90).lte(90),
    lon: z.number().gte(-180).lte(180),
    corridor_km: z.number().gte(0).lte(600),
    detour_km: z.number().gte(0).lte(120),
    arrival_soc_pct: z.number().gte(5).lte(100),
    exit_soc_pct: z.number().gt(5).lte(100),
    connector_max_power_kw: z.number().gt(0).lte(500),
    wait_minutes: z.number().gte(0).lte(1440),
    charge_minutes: z.number().gt(0).lte(1440),
    detour_minutes: z.number().gte(0).lte(240),
    energy_added_kwh: z.number().gt(0).lte(300),
    estimated_cost_tl: z.number().gte(0).lte(30000),
    price_per_kwh: z.number().gte(0).lte(100),
    predicted_occupancy: z.number().gte(0).lte(1),
  })
  .strict();
export type ChargingStopPlan = z.infer<typeof ChargingStopPlanSchema>;

export const CorridorSegmentTraceSchema = z
  .object({
    segment_id: z.string().min(1).max(32),
    name: z.string().min(1).max(80),
    start_km: z.number().gte(0).lte(600),
    end_km: z.number().gte(0).lte(600),
    distance_km: z.number().gt(0).lte(600),
    slope_pct: z.number().gte(-30).lte(30),
    entry_soc_pct: z.number().gte(0).lte(100),
    exit_soc_pct: z.number().gte(0).lte(100),
    end_lat: z.number().gte(-90).lte(90),
    end_lon: z.number().gte(-180).lte(180),
  })
  .strict();
export type CorridorSegmentTrace = z.infer<typeof CorridorSegmentTraceSchema>;

export const RouteWaypointSchema = z
  .object({
    lat: z.number().gte(-90).lte(90),
    lon: z.number().gte(-180).lte(180),
    label: z.string().min(1).max(120),
    kind: z.enum(["origin", "corridor", "charging_stop", "destination"]),
  })
  .strict();
export type RouteWaypoint = z.infer<typeof RouteWaypointSchema>;

export const RoutePlanResponseSchema = z
  .object({
    strategy: RoutingStrategySchema,
    reachable: z.boolean(),
    warning: z.string().max(280).nullable(),
    origin_km: z.number().gte(0).lte(600),
    destination_km: z.number().gte(0).lte(600),
    total_distance_km: z.number().gte(0).lte(1200),
    drive_minutes: z.number().gte(0).lte(2880),
    total_wait_minutes: z.number().gte(0).lte(2880),
    total_charge_minutes: z.number().gte(0).lte(2880),
    total_time_minutes: z.number().gte(0).lte(5760),
    total_energy_kwh: z.number().gte(0).lte(1000),
    total_charging_cost_tl: z.number().gte(0).lte(50000),
    arrival_soc_pct: z.number().gte(0).lte(100),
    min_corridor_soc_pct: z.number().gte(0).lte(100),
    stops: z.array(ChargingStopPlanSchema).max(10),
    segments: z.array(CorridorSegmentTraceSchema).max(32),
    waypoints: z.array(RouteWaypointSchema).max(64),
    confidence: z.number().gte(0).lte(1),
  })
  .strict();
export type RoutePlanResponse = z.infer<typeof RoutePlanResponseSchema>;
