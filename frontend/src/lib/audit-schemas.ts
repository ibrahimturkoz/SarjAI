import { z } from "zod";
import { RoutingStrategySchema } from "./schemas";

export const AuditCategorySchema = z.enum([
  "scenario_trigger",
  "agent_recommend",
  "agent_replan",
  "simulation_reset",
]);
export type AuditCategory = z.infer<typeof AuditCategorySchema>;

export const AuditSeveritySchema = z.enum(["info", "warning", "critical"]);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const AuditExportFormatSchema = z.enum(["json", "md"]);
export type AuditExportFormat = z.infer<typeof AuditExportFormatSchema>;

const FORBIDDEN_AUDIT_TOKENS = [
  "sk-",
  "api_key",
  "llm_api_key",
  "authorization:",
  "bearer ",
  "password=",
  "secret=",
  "<script",
  "javascript:",
  "driver_note",
] as const;

function isSafeAuditString(val: string): boolean {
  const lowered = val.toLowerCase();
  return !FORBIDDEN_AUDIT_TOKENS.some((tok) => lowered.includes(tok));
}

export const AuditCandidateBriefSchema = z
  .object({
    station_id: z.string().min(1).max(64),
    station_name: z.string().min(1).max(120),
    composite_score: z.number().gte(0).lte(100),
    total_minutes: z.number().gt(0).lte(4320),
    estimated_cost_tl: z.number().gte(0).lte(30000),
    arrival_soc_pct: z.number().gte(0).lte(100),
  })
  .strict();
export type AuditCandidateBrief = z.infer<typeof AuditCandidateBriefSchema>;

export const AuditEventRecordSchema = z
  .object({
    id: z.number().int().gte(1),
    created_at: z.string().min(10).max(64),
    tick: z.number().int().gte(0),
    seed: z.number().int().gte(0).lte(2147483647),
    category: AuditCategorySchema,
    severity: AuditSeveritySchema,
    event_type: z.string().min(1).max(64),
    vehicle_id: z.string().min(1).max(64).nullable().optional(),
    station_id: z.string().min(1).max(64).nullable().optional(),
    previous_station_id: z.string().min(1).max(64).nullable().optional(),
    strategy: RoutingStrategySchema.nullable().optional(),
    confidence: z.number().gte(0).lte(1).nullable().optional(),
    is_fallback: z.boolean(),
    prompt_injection_blocked: z.boolean(),
    title: z
      .string()
      .min(3)
      .max(140)
      .refine(isSafeAuditString, "Unsafe or secret token detected in audit title"),
    summary: z
      .string()
      .min(5)
      .max(320)
      .refine(isSafeAuditString, "Unsafe or secret token detected in audit summary"),
    rationale: z
      .array(
        z
          .string()
          .min(3)
          .max(240)
          .refine(isSafeAuditString, "Unsafe token in audit rationale"),
      )
      .max(6),
    top_candidates: z.array(AuditCandidateBriefSchema).max(5),
    integrity_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();
export type AuditEventRecord = z.infer<typeof AuditEventRecordSchema>;

export const AuditEventListResponseSchema = z
  .object({
    total: z.number().int().gte(0),
    seed: z.number().int().gte(0).lte(2147483647),
    tick: z.number().int().gte(0),
    events: z.array(AuditEventRecordSchema).max(200),
  })
  .strict();
export type AuditEventListResponse = z.infer<typeof AuditEventListResponseSchema>;

export const TripAuditSummarySchema = z
  .object({
    total_events: z.number().int().gte(0),
    scenario_count: z.number().int().gte(0),
    recommendation_count: z.number().int().gte(0),
    replan_count: z.number().int().gte(0),
    critical_count: z.number().int().gte(0),
    fallback_decision_count: z.number().int().gte(0),
    blocked_injection_count: z.number().int().gte(0),
    mean_confidence: z.number().gte(0).lte(1).nullable().optional(),
  })
  .strict();
export type TripAuditSummary = z.infer<typeof TripAuditSummarySchema>;

export const TripAuditReportSchema = z
  .object({
    report_version: z.literal("1.0"),
    generated_at: z.string().min(10).max(64),
    seed: z.number().int().gte(0).lte(2147483647),
    active_tick: z.number().int().gte(0),
    vehicle_filter: z.string().min(1).max(64).nullable().optional(),
    summary: TripAuditSummarySchema,
    events: z.array(AuditEventRecordSchema).max(200),
  })
  .strict();
export type TripAuditReport = z.infer<typeof TripAuditReportSchema>;
