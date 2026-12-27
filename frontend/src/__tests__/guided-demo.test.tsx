import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { GuidedDemoPanel } from "../features/GuidedDemoPanel";
import { DEFAULT_GUIDED_PRESETS } from "../lib/demo-client";
import {
  GuidedDemoRunResponseSchema,
  type GuidedDemoRunResponse,
} from "../lib/demo-schemas";
import {
  REPLAN_TEST_STATIONS,
  REPLAN_TEST_VEHICLES,
  makeRecommendFixture,
  makeReplanFixture,
} from "./replan-fixtures";

const INITIAL_RECOMMEND_FIXTURE = makeRecommendFixture();
const REPLAN_FAULT_FIXTURE = makeReplanFixture();

const SAMPLE_GUIDED_OUTCOME: GuidedDemoRunResponse = {
  preset_id: "target_station_fault_replan",
  title: "3. Hedef İstasyon Arızası & Anlık Replan",
  narrative: REPLAN_FAULT_FIXTURE.recommendation.summary,
  active_vehicle_id: "veh-1",
  strategy: "fastest",
  elapsed_ms: 18.4,
  steps_executed: [
    {
      step_index: 1,
      layer: "simulator",
      description: "Simülasyon Seed 42 ile başlatıldı ve koridor akışı ısıtıldı.",
    },
    {
      step_index: 2,
      layer: "agent",
      description: "Başlangıç şarj durağı st-1 olarak 3 aday arasından seçildi.",
    },
    {
      step_index: 3,
      layer: "scenario",
      description: "Birincil önerilen istasyon (st-1) arızalı duruma geçirildi.",
    },
    {
      step_index: 4,
      layer: "replan",
      description: "Yeni durak: st-2 (fastest stratejisi, güven 0.91).",
    },
  ],
  snapshot: {
    type: "snapshot",
    tick: 1,
    demo_mode: true,
    vehicles: REPLAN_TEST_VEHICLES,
    stations: REPLAN_TEST_STATIONS,
  },
  initial_recommendation: INITIAL_RECOMMEND_FIXTURE,
  replan_result: REPLAN_FAULT_FIXTURE,
  telemetry_profile: {
    vehicle_id: "veh-1",
    strategy: "fastest",
    connector_power_kw: 180,
    current_soc_pct: 22,
    target_soc_pct: 95,
    taper_knee_soc_pct: 80,
    power_at_knee_kw: 146,
    minutes_to_knee: 19.5,
    charging: {
      energy_added_kwh: 54.7,
      charging_minutes: 34.2,
      average_power_kw: 96.0,
      peak_power_kw: 160.0,
      taper_minutes_above_80: 14.7,
      recommended_exit_soc: 80,
      estimated_cost_tl: 459.5,
      curve_points: [
        { soc_pct: 22, power_kw: 158, elapsed_minutes: 0 },
        { soc_pct: 80, power_kw: 146, elapsed_minutes: 19.5 },
        { soc_pct: 95, power_kw: 48, elapsed_minutes: 34.2 },
      ],
      confidence: 0.92,
    },
    corridor_points: [
      {
        corridor_km: 120,
        elevation_m: 205,
        slope_pct: 1.5,
        soc_pct: 22,
        segment_name: "Hendek",
        is_charging_stop: false,
        station_name: null,
        soc_jump_from_pct: null,
      },
      {
        corridor_km: 245,
        elevation_m: 910,
        slope_pct: 4.2,
        soc_pct: 80,
        segment_name: "Bolu Dağı",
        is_charging_stop: true,
        station_name: "Bolu Dağı DC #2",
        soc_jump_from_pct: 16,
      },
    ],
    min_soc_pct: 16,
    peak_elevation_m: 910,
    control: { paused: false, speed_multiplier: 1, tick: 1, seed: 42 },
  },
  recent_audit_events: [],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Faz 9 Rehberli Demo Paneli, Zod Doğrulaması ve Erişilebilirlik", () => {
  it("3 tek-tık demo senaryosunu listeler, çalıştırır ve adım izini erişilebilir sunar", async () => {
    const parsed = GuidedDemoRunResponseSchema.safeParse(SAMPLE_GUIDED_OUTCOME);
    expect(parsed.success).toBe(true);

    const onComplete = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_GUIDED_OUTCOME), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <GuidedDemoPanel
        demoMode={true}
        initialPresets={[...DEFAULT_GUIDED_PRESETS]}
        onRunComplete={onComplete}
      />,
    );

    expect(screen.getByText(/1\. Normal Koridor Seyri/i)).toBeInTheDocument();
    expect(
      screen.getByText(/2\. Bolu Dağı Kritik Batarya \(%14 SoC\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3\. Hedef İstasyon Arızası & Anlık Replan/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: /3\. Hedef İstasyon Arızası & Anlık Replan rehberli demo senaryosunu başlat/i,
      }),
    );

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toHaveTextContent(/tamamlandı/i);
    expect(screen.getByText(/Adım 4 \(replan\):/i)).toBeInTheDocument();
  });

  it("DEMO_MODE kapalıyken gizlenir, API hatasında role=alert gösterir ve skip-link içerir", async () => {
    const { unmount } = render(<GuidedDemoPanel demoMode={false} />);
    expect(
      screen.queryByLabelText(/Rehberli demo senaryoları paneli/i),
    ).not.toBeInTheDocument();
    unmount();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Hız sınırı aşıldı", { status: 429 }),
    );
    render(<GuidedDemoPanel demoMode={true} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: /1\. Normal Koridor Seyri rehberli demo senaryosunu başlat/i,
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Rehberli demo çalıştırılamadı \(429\)/i,
      ),
    );

    render(
      <App
        initialState="ready"
        autoConnect={false}
        initialData={{
          tick: 1,
          demoMode: true,
          vehicles: REPLAN_TEST_VEHICLES,
          stations: REPLAN_TEST_STATIONS,
        }}
      />,
    );
    expect(screen.getByRole("link", { name: /Ana içeriğe atla/i })).toHaveAttribute(
      "href",
      "#main-content",
    );
  });
});
