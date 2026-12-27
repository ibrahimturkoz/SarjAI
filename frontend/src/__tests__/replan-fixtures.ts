import type {
  AgentRecommendResponse,
  AgentReplanResponse,
  ScoredStation,
} from "../lib/agent-schemas";
import type { Station, Vehicle } from "../lib/schemas";

export const REPLAN_TEST_VEHICLES: Vehicle[] = [
  {
    id: "veh-1",
    name: "TOGG T10X #1",
    lat: 40.82,
    lon: 30.15,
    battery_soc: 48,
    battery_capacity_kwh: 88.5,
    speed_kmh: 104,
    slope_pct: 1.2,
    ambient_temp_c: 19,
    destination_lat: 39.92,
    destination_lon: 32.85,
  },
];

export const REPLAN_TEST_STATIONS: Station[] = [
  {
    id: "st-1",
    name: "Sapanca Hızlı Şarj #1",
    lat: 40.71,
    lon: 30.27,
    status: "available",
    connectors: [
      { id: "c-1", connector_type: "CCS2", max_power_kw: 180, status: "available" },
    ],
    queue_count: 0,
    price_per_kwh: 8.4,
  },
  {
    id: "st-2",
    name: "Düzce Otoyol Şarj #2",
    lat: 40.84,
    lon: 31.16,
    status: "available",
    connectors: [
      { id: "c-2", connector_type: "CCS2", max_power_kw: 240, status: "available" },
    ],
    queue_count: 0,
    price_per_kwh: 8.9,
  },
  {
    id: "st-3",
    name: "Bolu Dağı Şarj #3",
    lat: 40.73,
    lon: 31.61,
    status: "occupied",
    connectors: [
      { id: "c-3", connector_type: "CCS2", max_power_kw: 150, status: "occupied" },
    ],
    queue_count: 1,
    price_per_kwh: 8.1,
  },
];

export function makeScoredFixtures(winnerFirst: boolean): ScoredStation[] {
  const ordered = winnerFirst
    ? REPLAN_TEST_STATIONS
    : [REPLAN_TEST_STATIONS[1], REPLAN_TEST_STATIONS[0], REPLAN_TEST_STATIONS[2]];
  return ordered.map((st, idx) => ({
    station_id: st.id,
    station_name: st.name,
    corridor_km: 110 + idx * 45,
    detour_km: 1.4,
    arrival_soc_pct: 32 - idx * 4,
    target_exit_soc_pct: 80,
    connector_max_power_kw: 180,
    travel_minutes: 15 + idx * 8,
    wait_minutes: idx * 1.5,
    charge_minutes: 21,
    total_minutes: 36 + idx * 9.5,
    energy_added_kwh: 42,
    estimated_cost_tl: 340 + idx * 18,
    predicted_occupancy: 0.35 + idx * 0.12,
    safety_score: 88 - idx * 4,
    composite_score: 92 - idx * 5,
  }));
}

export function makeRecommendFixture(): AgentRecommendResponse {
  const scored = makeScoredFixtures(true);
  return {
    strategy: "fastest",
    event_type: "manual_replan",
    recommendation: {
      id: "rec-veh-1-fastest",
      vehicle_id: "veh-1",
      recommended_station_id: "st-1",
      summary: "En Hızlı modda Sapanca Hızlı Şarj #1 önerildi.",
      rationale: ["En düşük toplam süre", "%80 CC-CV eşiği korundu"],
      alternatives: scored.map((c) => ({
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
      created_at: "2026-12-27T02:00:00Z",
    },
    scored_candidates: scored,
    reasoning_steps: [
      { step_index: 1, stage: "telemetry", title: "Telemetri", detail: "SoC %48" },
      { step_index: 2, stage: "filtering", title: "Filtreleme", detail: "3 aday aktif" },
      { step_index: 3, stage: "scoring", title: "Puanlama", detail: "CC-CV hesaplandı" },
      { step_index: 4, stage: "decision", title: "Karar", detail: "Sapanca seçildi" },
    ],
    tool_calls: [],
    context_tokens_used: 0,
    prompt_injection_blocked: false,
    route_plan: null,
  };
}

export function makeReplanFixture(): AgentReplanResponse {
  const scored = makeScoredFixtures(false);
  return {
    replan_performed: true,
    trigger: {
      needs_replan: true,
      primary_reason: "station_fault",
      triggered_reasons: ["station_fault"],
      previous_station_id: "st-1",
      previous_station_status: "faulted",
      battery_drop_pct: 0,
      eta_delay_minutes: 0,
      explanation: "Önceki durak Sapanca Hızlı Şarj #1 arızalandı; yeni rota hesaplandı.",
    },
    comparison: {
      previous_station_id: "st-1",
      previous_station_name: "Sapanca Hızlı Şarj #1",
      new_station_id: "st-2",
      new_station_name: "Düzce Otoyol Şarj #2",
      station_changed: true,
      previous_strategy: "fastest",
      new_strategy: "fastest",
      previous_total_minutes: 36,
      new_total_minutes: 39.5,
      time_delta_minutes: 3.5,
      previous_cost_tl: 340,
      new_cost_tl: 358,
      cost_delta_tl: 18,
      previous_arrival_soc_pct: 32,
      new_arrival_soc_pct: 28,
      safety_delta_pts: 2,
      summary: "Arızalanan Sapanca Hızlı Şarj #1 yerine Düzce Otoyol Şarj #2 seçildi.",
    },
    previous_waypoints: [
      { lat: 40.82, lon: 30.15, label: "TOGG T10X #1", kind: "origin" },
      { lat: 40.71, lon: 30.27, label: "Eski Durak", kind: "charging_stop" },
      { lat: 39.92, lon: 32.85, label: "Ankara", kind: "destination" },
    ],
    strategy: "fastest",
    event_type: "station_fault",
    recommendation: {
      id: "replan-veh-1-station_fault",
      vehicle_id: "veh-1",
      recommended_station_id: "st-2",
      summary: "Arızalanan Sapanca yerine Düzce Otoyol Şarj #2 önerildi.",
      rationale: [
        "Önceki durak Sapanca Hızlı Şarj #1 arızalandı.",
        "Düzce Otoyol Şarj #2 240 kW DC gücüyle en hızlı aktif alternatif.",
      ],
      alternatives: scored.map((c) => ({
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
      created_at: "2026-12-27T02:01:00Z",
    },
    scored_candidates: scored,
    reasoning_steps: [
      {
        step_index: 1,
        stage: "replan_trigger",
        title: "Tetikleyici Analizi",
        detail: "Sapanca Hızlı Şarj #1 arızalı.",
      },
      { step_index: 2, stage: "telemetry", title: "Telemetri", detail: "SoC %48" },
      { step_index: 3, stage: "scoring", title: "Puanlama", detail: "Aktif adaylar" },
      {
        step_index: 4,
        stage: "plan_diff",
        title: "Eski vs Yeni",
        detail: "Sapanca → Düzce (+3.5 dk)",
      },
    ],
    tool_calls: [],
    context_tokens_used: 0,
    prompt_injection_blocked: false,
    route_plan: null,
  };
}
