import { z } from "zod";
import { AgentRecommendResponseSchema, AgentReplanResponseSchema } from "./agent-schemas";
import { AuditEventRecordSchema } from "./audit-schemas";
import { RoutingStrategySchema, WsSnapshotMessageSchema } from "./schemas";
import { VehicleTelemetryProfileSchema } from "./telemetry-schemas";

export const GuidedDemoPresetIdSchema = z.enum([
  "normal_cruise",
  "bolu_critical_battery",
  "target_station_fault_replan",
]);
export type GuidedDemoPresetId = z.infer<typeof GuidedDemoPresetIdSchema>;

export const GuidedDemoPresetInfoSchema = z
  .object({
    preset_id: GuidedDemoPresetIdSchema,
    step_number: z.number().int().gte(1).lte(3),
    title: z.string().min(4).max(90),
    subtitle: z.string().min(8).max(160),
    default_vehicle_id: z.string().min(1).max(64),
    strategy: RoutingStrategySchema,
    highlights: z.array(z.string().min(4).max(160)).min(2).max(4),
  })
  .strict();
export type GuidedDemoPresetInfo = z.infer<typeof GuidedDemoPresetInfoSchema>;

export const GuidedDemoRunRequestSchema = z
  .object({
    preset_id: GuidedDemoPresetIdSchema,
    seed: z.number().int().gte(0).lte(2147483647).default(42),
  })
  .strict();
export type GuidedDemoRunRequest = z.infer<typeof GuidedDemoRunRequestSchema>;

export const GuidedDemoStepTraceSchema = z
  .object({
    step_index: z.number().int().gte(1).lte(8),
    layer: z.string().min(2).max(48),
    description: z.string().min(6).max(220),
  })
  .strict();
export type GuidedDemoStepTrace = z.infer<typeof GuidedDemoStepTraceSchema>;

export const GuidedDemoRunResponseSchema = z
  .object({
    preset_id: GuidedDemoPresetIdSchema,
    title: z.string().min(4).max(90),
    narrative: z.string().min(12).max(320),
    active_vehicle_id: z.string().min(1).max(64),
    strategy: RoutingStrategySchema,
    elapsed_ms: z.number().gte(0).lte(30000),
    steps_executed: z.array(GuidedDemoStepTraceSchema).min(3).max(8),
    snapshot: WsSnapshotMessageSchema,
    initial_recommendation: AgentRecommendResponseSchema,
    replan_result: AgentReplanResponseSchema.nullable().default(null),
    telemetry_profile: VehicleTelemetryProfileSchema,
    recent_audit_events: z.array(AuditEventRecordSchema).max(20).default([]),
  })
  .strict();
export type GuidedDemoRunResponse = z.infer<typeof GuidedDemoRunResponseSchema>;
