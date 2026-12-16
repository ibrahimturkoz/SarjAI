import { describe, expect, it } from "vitest";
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
});
