import { z } from "zod";
import {
  ChargingEstimateSchema,
  RoutingStrategySchema,
  WsDeltaMessageSchema,
  WsSnapshotMessageSchema,
} from "./schemas";

export const SimulationSpeedSchema = z.union([z.literal(1), z.literal(2), z.literal(5)]);
export type SimulationSpeed = z.infer<typeof SimulationSpeedSchema>;

export const SimulationControlActionSchema = z.enum([
  "pause",
  "resume",
  "set_speed",
  "step",
  "reset",
]);
export type SimulationControlAction = z.infer<typeof SimulationControlActionSchema>;

export const SimulationControlStateSchema = z
  .object({
    paused: z.boolean(),
    speed_multiplier: SimulationSpeedSchema,
    tick: z.number().int().gte(0),
    seed: z.number().int().gte(0),
  })
  .strict();
export type SimulationControlState = z.infer<typeof SimulationControlStateSchema>;

export const SimulationControlRequestSchema = z
  .object({
    action: SimulationControlActionSchema,
    speed_multiplier: SimulationSpeedSchema.nullable().optional(),
    seed: z.number().int().gte(0).lte(2147483647).nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.action !== "set_speed" ||
      (data.speed_multiplier !== undefined && data.speed_multiplier !== null),
    {
      message: "speed_multiplier is required when action is set_speed",
      path: ["speed_multiplier"],
    },
  );
export type SimulationControlRequest = z.infer<typeof SimulationControlRequestSchema>;

export const SimulationControlResponseSchema = z
  .object({
    control: SimulationControlStateSchema,
    snapshot: WsSnapshotMessageSchema.nullable().optional(),
    delta: WsDeltaMessageSchema.nullable().optional(),
  })
  .strict();
export type SimulationControlResponse = z.infer<typeof SimulationControlResponseSchema>;

export const CorridorElevationPointSchema = z
  .object({
    corridor_km: z.number().gte(0).lte(600),
    elevation_m: z.number().gte(0).lte(3000),
    slope_pct: z.number().gte(-30).lte(30),
    soc_pct: z.number().gte(0).lte(100),
    segment_name: z.string().min(1).max(120),
    is_charging_stop: z.boolean().default(false),
    station_name: z.string().max(120).nullable().optional(),
    soc_jump_from_pct: z.number().gte(0).lte(100).nullable().optional(),
  })
  .strict();
export type CorridorElevationPoint = z.infer<typeof CorridorElevationPointSchema>;

export const VehicleTelemetryProfileSchema = z
  .object({
    vehicle_id: z.string().min(1).max(64),
    strategy: RoutingStrategySchema,
    connector_power_kw: z.number().gt(0).lte(500),
    current_soc_pct: z.number().gte(0).lte(100),
    target_soc_pct: z.number().gt(0).lte(100),
    taper_knee_soc_pct: z.number().gte(50).lte(95),
    power_at_knee_kw: z.number().gt(0).lte(500),
    minutes_to_knee: z.number().gte(0),
    charging: ChargingEstimateSchema,
    corridor_points: z.array(CorridorElevationPointSchema).min(2).max(64),
    min_soc_pct: z.number().gte(0).lte(100),
    peak_elevation_m: z.number().gte(0).lte(3000),
    control: SimulationControlStateSchema,
  })
  .strict();
export type VehicleTelemetryProfile = z.infer<typeof VehicleTelemetryProfileSchema>;
