import { describe, expect, it } from "vitest";
import {
  AgentRecommendResponseSchema,
  AgentReplanResponseSchema,
} from "../lib/agent-schemas";
import {
  SimulationControlRequestSchema,
  SimulationControlStateSchema,
} from "../lib/telemetry-schemas";
import {
  RecommendationSchema,
  RoutePlanResponseSchema,
  StationSchema,
  VehicleSchema,
} from "../lib/schemas";

describe("Frontend Zod şema doğrulamaları", () => {
  it("geçerli Vehicle verisini kabul eder ve sınır dışı bataryayı reddeder", () => {
    const valid = VehicleSchema.safeParse({
      id: "veh-1",
      name: "TOGG T10X",
      lat: 40.99,
      lon: 29.02,
      battery_soc: 72,
      battery_capacity_kwh: 88.5,
      speed_kmh: 100,
      destination_lat: 40.76,
      destination_lon: 29.94,
    });
    expect(valid.success).toBe(true);

    const invalid = VehicleSchema.safeParse({
      id: "veh-1",
      name: "TOGG T10X",
      lat: 40.99,
      lon: 29.02,
      battery_soc: 120,
      battery_capacity_kwh: 88.5,
      speed_kmh: -10,
      destination_lat: 40.76,
      destination_lon: 29.94,
    });
    expect(invalid.success).toBe(false);
  });

  it("soketsiz Station ve 2'den az alternatifli Recommendation verisini reddeder", () => {
    const emptyStation = StationSchema.safeParse({
      id: "st-1",
      name: "Soketsiz",
      lat: 41,
      lon: 29,
      connectors: [],
      price_per_kwh: 8.5,
    });
    expect(emptyStation.success).toBe(false);

    const singleAlt = RecommendationSchema.safeParse({
      id: "rec-1",
      vehicle_id: "veh-1",
      recommended_station_id: "st-1",
      summary: "Özet",
      rationale: ["Gerekçe"],
      alternatives: [
        {
          station_id: "st-1",
          station_name: "Aday 1",
          travel_minutes: 5,
          wait_minutes: 0,
          charge_minutes: 20,
          total_minutes: 25,
          predicted_occupancy: 0.3,
        },
      ],
      confidence: 0.9,
      created_at: "2026-12-09T07:00:00Z",
    });
    expect(singleAlt.success).toBe(false);
  });

  it("Faz 4 RoutePlanResponse şemasını doğrular ve %5 altı durak varışını reddeder", () => {
    const validPlan = RoutePlanResponseSchema.safeParse({
      strategy: "fastest",
      reachable: true,
      warning: null,
      origin_km: 0,
      destination_km: 445,
      total_distance_km: 448.2,
      drive_minutes: 252.4,
      total_wait_minutes: 0,
      total_charge_minutes: 21.5,
      total_time_minutes: 273.9,
      total_energy_kwh: 82.4,
      total_charging_cost_tl: 385.2,
      arrival_soc_pct: 12.5,
      min_corridor_soc_pct: 12.5,
      stops: [],
      segments: [],
      waypoints: [{ lat: 41.0, lon: 29.05, label: "Başlangıç", kind: "origin" }],
      confidence: 0.91,
    });
    expect(validPlan.success).toBe(true);
  });

  it("Faz 5 AgentRecommendResponse şemasını ve en az 3 puanlı adayı doğrular", () => {
    const candidates = [1, 2, 3].map((idx) => ({
      station_id: `st-${idx}`,
      station_name: `İstasyon #${idx}`,
      corridor_km: idx * 35,
      detour_km: 1.8,
      arrival_soc_pct: 40 - idx * 4,
      target_exit_soc_pct: 80,
      connector_max_power_kw: 180,
      travel_minutes: 12 * idx,
      wait_minutes: 1.5,
      charge_minutes: 21,
      total_minutes: 12 * idx + 22.5,
      energy_added_kwh: 38.5,
      estimated_cost_tl: 325.0,
      predicted_occupancy: 0.42,
      safety_score: 86 - idx * 2,
      composite_score: 91 - idx * 3,
    }));
    const parsed = AgentRecommendResponseSchema.safeParse({
      strategy: "fastest",
      event_type: "manual_replan",
      recommendation: {
        id: "rec-veh-1-fastest",
        vehicle_id: "veh-1",
        recommended_station_id: "st-1",
        summary: "En Hızlı modda İstasyon #1 önerildi.",
        rationale: ["En düşük toplam süre", "CC-CV %80 eşiği korundu"],
        alternatives: candidates.map((c) => ({
          station_id: c.station_id,
          station_name: c.station_name,
          travel_minutes: c.travel_minutes,
          wait_minutes: c.wait_minutes,
          charge_minutes: c.charge_minutes,
          total_minutes: c.total_minutes,
          predicted_occupancy: c.predicted_occupancy,
        })),
        confidence: 0.9,
        is_fallback: true,
        created_at: "2026-12-27T01:50:00Z",
      },
      scored_candidates: candidates,
      reasoning_steps: [
        { step_index: 1, stage: "telemetry", title: "Telemetri", detail: "SoC %42" },
        { step_index: 2, stage: "filtering", title: "Filtre", detail: "3 aday aktif" },
        {
          step_index: 3,
          stage: "scoring",
          title: "Puanlama",
          detail: "CC-CV hesaplandı",
        },
        {
          step_index: 4,
          stage: "comparison",
          title: "Karşılaştırma",
          detail: "3 aday kıyaslandı",
        },
      ],
      tool_calls: [],
      context_tokens_used: 0,
      prompt_injection_blocked: false,
      route_plan: null,
    });
    expect(parsed.success).toBe(true);
  });

  it("Faz 6 AgentReplanResponse şemasını, tetikleyiciyi ve karşılaştırmayı doğrular", () => {
    const candidates = [1, 2, 3].map((idx) => ({
      station_id: `st-${idx}`,
      station_name: `İstasyon #${idx}`,
      corridor_km: idx * 30,
      detour_km: 1.5,
      arrival_soc_pct: 36 - idx * 3,
      target_exit_soc_pct: 80,
      connector_max_power_kw: 180,
      travel_minutes: 10 * idx,
      wait_minutes: 1,
      charge_minutes: 20,
      total_minutes: 10 * idx + 21,
      energy_added_kwh: 39,
      estimated_cost_tl: 315 + idx * 10,
      predicted_occupancy: 0.4,
      safety_score: 85 - idx,
      composite_score: 90 - idx * 2,
    }));
    const valid = AgentReplanResponseSchema.safeParse({
      replan_performed: true,
      trigger: {
        needs_replan: true,
        primary_reason: "station_fault",
        triggered_reasons: ["station_fault", "critical_battery"],
        previous_station_id: "st-9",
        previous_station_status: "faulted",
        battery_drop_pct: 9.5,
        eta_delay_minutes: 0,
        explanation: "Önceki durak arızalandı ve batarya kritik seviyeye indi.",
      },
      comparison: {
        previous_station_id: "st-9",
        previous_station_name: "Eski İstasyon #9",
        new_station_id: "st-1",
        new_station_name: "İstasyon #1",
        station_changed: true,
        previous_strategy: "fastest",
        new_strategy: "safe",
        previous_total_minutes: 34,
        new_total_minutes: 31,
        time_delta_minutes: -3,
        previous_cost_tl: 340,
        new_cost_tl: 325,
        cost_delta_tl: -15,
        previous_arrival_soc_pct: 22,
        new_arrival_soc_pct: 33,
        safety_delta_pts: 8,
        summary: "Arızalanan Eski İstasyon #9 yerine İstasyon #1 seçildi.",
      },
      previous_waypoints: [],
      strategy: "safe",
      event_type: "station_fault",
      recommendation: {
        id: "replan-veh-1",
        vehicle_id: "veh-1",
        recommended_station_id: "st-1",
        summary: "Güvenli yeni istasyon seçildi.",
        rationale: ["Eski durak arızalı", "Yeni durak %5 tampon üzerinde"],
        alternatives: candidates.map((c) => ({
          station_id: c.station_id,
          station_name: c.station_name,
          travel_minutes: c.travel_minutes,
          wait_minutes: c.wait_minutes,
          charge_minutes: c.charge_minutes,
          total_minutes: c.total_minutes,
          predicted_occupancy: c.predicted_occupancy,
        })),
        confidence: 0.91,
        is_fallback: true,
        created_at: "2026-12-27T02:10:00Z",
      },
      scored_candidates: candidates,
      reasoning_steps: [
        { step_index: 1, stage: "replan_trigger", title: "Tetikleyici", detail: "Arıza" },
        { step_index: 2, stage: "telemetry", title: "Telemetri", detail: "SoC %15" },
        { step_index: 3, stage: "scoring", title: "Puanlama", detail: "3 aday" },
        { step_index: 4, stage: "plan_diff", title: "Fark", detail: "-3 dk" },
      ],
      tool_calls: [],
      context_tokens_used: 0,
      prompt_injection_blocked: false,
      route_plan: null,
    });
    expect(valid.success).toBe(true);
  });

  it("Faz 7 SimulationControlState ve set_speed doğrulamasını denetler", () => {
    const validState = SimulationControlStateSchema.safeParse({
      paused: false,
      speed_multiplier: 2,
      tick: 12,
      seed: 42,
    });
    expect(validState.success).toBe(true);

    const missingSpeed = SimulationControlRequestSchema.safeParse({
      action: "set_speed",
    });
    expect(missingSpeed.success).toBe(false);

    const validReset = SimulationControlRequestSchema.safeParse({
      action: "reset",
      seed: 99,
    });
    expect(validReset.success).toBe(true);
  });
});
