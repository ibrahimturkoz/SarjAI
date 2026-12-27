import { z } from "zod";
import {
  OperationalStatusSchema,
  RecommendationSchema,
  RoutePlanResponseSchema,
  RouteWaypointSchema,
  RoutingStrategySchema,
} from "./schemas";

export const AgentEventTypeSchema = z.enum([
  "manual_replan",
  "critical_battery",
  "station_fault",
  "high_congestion",
]);
export type AgentEventType = z.infer<typeof AgentEventTypeSchema>;

export const ReasoningStageSchema = z.enum([
  "replan_trigger",
  "telemetry",
  "filtering",
  "scoring",
  "comparison",
  "decision",
  "plan_diff",
  "llm_review",
]);
export type ReasoningStage = z.infer<typeof ReasoningStageSchema>;

export const AllowedToolNameSchema = z.enum([
  "get_station_load",
  "simulate_cc_cv_charge",
  "check_corridor_reachability",
]);
export type AllowedToolName = z.infer<typeof AllowedToolNameSchema>;

export const ReplanTriggerReasonSchema = z.enum([
  "station_fault",
  "high_congestion",
  "critical_battery",
  "battery_deviation",
  "eta_delay",
  "strategy_change",
  "manual_request",
]);
export type ReplanTriggerReason = z.infer<typeof ReplanTriggerReasonSchema>;

export const ReasoningStepSchema = z
  .object({
    step_index: z.number().int().gte(1).lte(12),
    stage: ReasoningStageSchema,
    title: z.string().min(1).max(100),
    detail: z.string().min(1).max(280),
  })
  .strict();
export type ReasoningStep = z.infer<typeof ReasoningStepSchema>;

export const ScoredStationSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    station_name: z.string().min(1).max(120),
    corridor_km: z.number().gte(0).lte(600),
    detour_km: z.number().gte(0).lte(120),
    arrival_soc_pct: z.number().gte(0).lte(100),
    target_exit_soc_pct: z.number().gt(5).lte(100),
    connector_max_power_kw: z.number().gt(0).lte(500),
    travel_minutes: z.number().gte(0).lte(1440),
    wait_minutes: z.number().gte(0).lte(1440),
    charge_minutes: z.number().gt(0).lte(1440),
    total_minutes: z.number().gt(0).lte(4320),
    energy_added_kwh: z.number().gt(0).lte(300),
    estimated_cost_tl: z.number().gte(0).lte(30000),
    predicted_occupancy: z.number().gte(0).lte(1),
    safety_score: z.number().gte(0).lte(100),
    composite_score: z.number().gte(0).lte(100),
  })
  .strict()
  .refine((row) => row.target_exit_soc_pct > row.arrival_soc_pct, {
    message: "target_exit_soc_pct must be greater than arrival_soc_pct",
    path: ["target_exit_soc_pct"],
  });
export type ScoredStation = z.infer<typeof ScoredStationSchema>;

export const ToolCallRecordSchema = z
  .object({
    tool_name: AllowedToolNameSchema,
    station_id: z.string().min(1).max(64),
    summary: z.string().min(1).max(200),
  })
  .strict();
export type ToolCallRecord = z.infer<typeof ToolCallRecordSchema>;

export const AgentRecommendRequestSchema = z
  .object({
    vehicle_id: z.string().min(1).max(64),
    strategy: RoutingStrategySchema.default("fastest"),
    event_type: AgentEventTypeSchema.default("manual_replan"),
    weather_condition: z.enum(["clear", "rain", "snow", "headwind"]).default("clear"),
    hour_of_day: z.number().int().gte(0).lte(23).default(14),
    is_weekend: z.boolean().default(false),
    max_alternatives: z.number().int().gte(3).lte(10).default(5),
    excluded_station_ids: z.array(z.string().min(1).max(64)).max(20).default([]),
    driver_note: z.string().max(240).nullable().optional(),
  })
  .strict();
export type AgentRecommendRequest = z.infer<typeof AgentRecommendRequestSchema>;

export const AgentRecommendResponseSchema = z
  .object({
    strategy: RoutingStrategySchema,
    event_type: AgentEventTypeSchema,
    recommendation: RecommendationSchema,
    scored_candidates: z.array(ScoredStationSchema).min(3).max(10),
    reasoning_steps: z.array(ReasoningStepSchema).min(4).max(10),
    tool_calls: z.array(ToolCallRecordSchema).max(6).default([]),
    context_tokens_used: z.number().int().gte(0).lte(2000).default(0),
    prompt_injection_blocked: z.boolean().default(false),
    route_plan: RoutePlanResponseSchema.nullable().default(null),
  })
  .strict()
  .refine(
    (res) =>
      res.scored_candidates.some(
        (row) => row.station_id === res.recommendation.recommended_station_id,
      ),
    {
      message: "recommended_station_id must exist in scored_candidates",
      path: ["recommendation", "recommended_station_id"],
    },
  );
export type AgentRecommendResponse = z.infer<typeof AgentRecommendResponseSchema>;

export const PreviousPlanSnapshotSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    station_name: z.string().min(1).max(120),
    strategy: RoutingStrategySchema.default("fastest"),
    total_minutes: z.number().gt(0).lte(4320),
    estimated_cost_tl: z.number().gte(0).lte(30000),
    arrival_soc_pct: z.number().gte(0).lte(100),
    safety_score: z.number().gte(0).lte(100).default(75),
    expected_vehicle_soc_pct: z.number().gte(0).lte(100).nullable().optional(),
    waypoints: z.array(RouteWaypointSchema).max(64).default([]),
  })
  .strict();
export type PreviousPlanSnapshot = z.infer<typeof PreviousPlanSnapshotSchema>;

export const ReplanTriggerSchema = z
  .object({
    needs_replan: z.boolean(),
    primary_reason: ReplanTriggerReasonSchema,
    triggered_reasons: z.array(ReplanTriggerReasonSchema).min(1).max(7),
    previous_station_id: z.string().max(64).nullable().default(null),
    previous_station_status: OperationalStatusSchema.nullable().default(null),
    battery_drop_pct: z.number().gte(-100).lte(100).default(0),
    eta_delay_minutes: z.number().gte(-720).lte(1440).default(0),
    explanation: z.string().min(10).max(280),
  })
  .strict();
export type ReplanTrigger = z.infer<typeof ReplanTriggerSchema>;

export const ReplanComparisonSchema = z
  .object({
    previous_station_id: z.string().min(1).max(64),
    previous_station_name: z.string().min(1).max(120),
    new_station_id: z.string().min(1).max(64),
    new_station_name: z.string().min(1).max(120),
    station_changed: z.boolean(),
    previous_strategy: RoutingStrategySchema,
    new_strategy: RoutingStrategySchema,
    previous_total_minutes: z.number().gt(0).lte(4320),
    new_total_minutes: z.number().gt(0).lte(4320),
    time_delta_minutes: z.number().gte(-4320).lte(4320),
    previous_cost_tl: z.number().gte(0).lte(30000),
    new_cost_tl: z.number().gte(0).lte(30000),
    cost_delta_tl: z.number().gte(-30000).lte(30000),
    previous_arrival_soc_pct: z.number().gte(0).lte(100),
    new_arrival_soc_pct: z.number().gte(0).lte(100),
    safety_delta_pts: z.number().gte(-100).lte(100),
    summary: z.string().min(10).max(280),
  })
  .strict();
export type ReplanComparison = z.infer<typeof ReplanComparisonSchema>;

export const AgentReplanRequestSchema = z
  .object({
    vehicle_id: z.string().min(1).max(64),
    strategy: RoutingStrategySchema.default("fastest"),
    event_type: AgentEventTypeSchema.default("manual_replan"),
    previous_plan: PreviousPlanSnapshotSchema.nullable().optional(),
    weather_condition: z.enum(["clear", "rain", "snow", "headwind"]).default("clear"),
    hour_of_day: z.number().int().gte(0).lte(23).default(14),
    is_weekend: z.boolean().default(false),
    max_alternatives: z.number().int().gte(3).lte(10).default(5),
    excluded_station_ids: z.array(z.string().min(1).max(64)).max(20).default([]),
    driver_note: z.string().max(240).nullable().optional(),
    force_replan: z.boolean().default(true),
  })
  .strict();
export type AgentReplanRequest = z.infer<typeof AgentReplanRequestSchema>;

export const AgentReplanResponseSchema = z
  .object({
    replan_performed: z.boolean(),
    trigger: ReplanTriggerSchema,
    comparison: ReplanComparisonSchema.nullable().default(null),
    previous_waypoints: z.array(RouteWaypointSchema).max(64).default([]),
    strategy: RoutingStrategySchema,
    event_type: AgentEventTypeSchema,
    recommendation: RecommendationSchema,
    scored_candidates: z.array(ScoredStationSchema).min(3).max(10),
    reasoning_steps: z.array(ReasoningStepSchema).min(4).max(12),
    tool_calls: z.array(ToolCallRecordSchema).max(6).default([]),
    context_tokens_used: z.number().int().gte(0).lte(2000).default(0),
    prompt_injection_blocked: z.boolean().default(false),
    route_plan: RoutePlanResponseSchema.nullable().default(null),
  })
  .strict()
  .refine(
    (res) =>
      res.scored_candidates.some(
        (row) => row.station_id === res.recommendation.recommended_station_id,
      ),
    {
      message: "recommended_station_id must exist in scored_candidates",
      path: ["recommendation", "recommended_station_id"],
    },
  );
export type AgentReplanResponse = z.infer<typeof AgentReplanResponseSchema>;
