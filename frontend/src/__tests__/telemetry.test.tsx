import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CcCvChargingChart } from "../components/CcCvChargingChart";
import { CorridorSocElevationChart } from "../components/CorridorSocElevationChart";
import { SimulationControlBar } from "../components/SimulationControlBar";
import { TelemetryAnalyticsPanel } from "../features/TelemetryAnalyticsPanel";
import type { RoutePlanResponse, Station, Vehicle } from "../lib/schemas";
import {
  buildCorridorElevationPoints,
  buildLocalCcCvEstimate,
} from "../lib/telemetry-curves";

const SAMPLE_VEHICLE: Vehicle = {
  id: "veh-1",
  name: "Araç #1",
  lat: 40.98,
  lon: 29.15,
  battery_soc: 24,
  battery_capacity_kwh: 88.5,
  speed_kmh: 104,
  slope_pct: 1.4,
  ambient_temp_c: 19,
  destination_lat: 39.9208,
  destination_lon: 32.8541,
};

const SAMPLE_STATIONS: Station[] = [
  {
    id: "st-bolu",
    name: "Bolu Highway DC",
    lat: 40.45,
    lon: 31.12,
    status: "available",
    connectors: [
      { id: "c-1", connector_type: "CCS2", max_power_kw: 180, status: "available" },
    ],
    queue_count: 0,
    price_per_kwh: 8.6,
  },
];

const SAMPLE_ROUTE: RoutePlanResponse = {
  strategy: "fastest",
  reachable: true,
  warning: null,
  origin_km: 0,
  destination_km: 445,
  total_distance_km: 447,
  drive_minutes: 250,
  total_wait_minutes: 0,
  total_charge_minutes: 24,
  total_time_minutes: 274,
  total_energy_kwh: 84,
  total_charging_cost_tl: 455,
  arrival_soc_pct: 28,
  min_corridor_soc_pct: 18,
  stops: [
    {
      station_id: "st-bolu",
      station_name: "Bolu Highway DC",
      lat: 40.45,
      lon: 31.12,
      corridor_km: 238,
      detour_km: 1.6,
      arrival_soc_pct: 22,
      exit_soc_pct: 80,
      connector_max_power_kw: 180,
      wait_minutes: 0,
      charge_minutes: 24,
      detour_minutes: 2,
      energy_added_kwh: 51.3,
      estimated_cost_tl: 441.2,
      price_per_kwh: 8.6,
      predicted_occupancy: 0.35,
    },
  ],
  segments: [
    {
      segment_id: "seg-01",
      name: "Kadıköy – Düzce",
      start_km: 0,
      end_km: 222,
      distance_km: 222,
      slope_pct: 1.1,
      entry_soc_pct: 72,
      exit_soc_pct: 26,
      end_lat: 40.5,
      end_lon: 30.95,
    },
    {
      segment_id: "seg-02",
      name: "Düzce – Bolu Dağı",
      start_km: 222,
      end_km: 268,
      distance_km: 46,
      slope_pct: 5.6,
      entry_soc_pct: 26,
      exit_soc_pct: 64,
      end_lat: 40.38,
      end_lon: 31.35,
    },
    {
      segment_id: "seg-03",
      name: "Bolu Dağı – Çankaya",
      start_km: 268,
      end_km: 445,
      distance_km: 177,
      slope_pct: -0.9,
      entry_soc_pct: 64,
      exit_soc_pct: 28,
      end_lat: 39.92,
      end_lon: 32.85,
    },
  ],
  waypoints: [
    { lat: 41.0, lon: 29.05, label: "Başlangıç", kind: "origin" },
    { lat: 39.92, lon: 32.85, label: "Varış", kind: "destination" },
  ],
  confidence: 0.92,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Faz 7 saf SVG telemetri grafikleri ve simülasyon kontrol çubuğu", () => {
  it("CcCvChargingChart %80 tapering kırılma noktasını ve ekran okuyucu özetini sunar", () => {
    const estimate = buildLocalCcCvEstimate(SAMPLE_VEHICLE, 180, 8.6, 95);
    render(
      <CcCvChargingChart
        charging={estimate}
        currentSocPct={24}
        targetSocPct={95}
        connectorPowerKw={180}
      />,
    );

    const svg = screen.getByRole("img", { name: /CC-CV şarj eğrisi/i });
    expect(svg).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/%80 tapering kırılma noktasında/i),
    );
    expect(screen.getByText(/%80 Kırılma/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Ekran okuyucu ve CC-CV kırılma noktası tablo özeti/i),
    ).toBeInTheDocument();
  });

  it("CorridorSocElevationChart şarj durağı sıçramasını ve rakım profilini erişilebilir çizer", () => {
    const points = buildCorridorElevationPoints(SAMPLE_ROUTE, SAMPLE_VEHICLE);
    render(
      <CorridorSocElevationChart
        points={points}
        minSocPct={18}
        peakElevationM={1420}
        strategy="fastest"
      />,
    );

    const svg = screen.getByRole("img", {
      name: /Koridor batarya SoC ve rakım profili/i,
    });
    expect(svg).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/Bolu Highway DC.*%22→%80/i),
    );
    expect(screen.getByText(/1 Şarj Sıçraması/i)).toBeInTheDocument();
    expect(screen.getByText(/⚡ %22→%80/i)).toBeInTheDocument();
  });

  it("grafikler yükleniyor, boş ve hata durumlarını WCAG uyumlu gösterir", () => {
    const { rerender } = render(
      <CcCvChargingChart
        state="loading"
        charging={null}
        currentSocPct={0}
        targetSocPct={90}
        connectorPowerKw={180}
      />,
    );
    expect(screen.getByText(/CC-CV şarj eğrisi hesaplanıyor/i)).toBeInTheDocument();

    rerender(
      <CorridorSocElevationChart
        state="error"
        points={[]}
        minSocPct={0}
        peakElevationM={0}
        strategy="safe"
        errorMessage="Telemetri servisine ulaşılamadı"
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Telemetri servisine ulaşılamadı/i,
    );
  });

  it("SimulationControlBar ve TelemetryAnalyticsPanel hız/duraklatma/adım/seed komutlarını senkronize eder", async () => {
    const onPause = vi.fn();
    const onSpeed = vi.fn();
    render(
      <SimulationControlBar
        control={{ paused: false, speed_multiplier: 1, tick: 4, seed: 42 }}
        demoMode={true}
        onTogglePause={onPause}
        onSelectSpeed={onSpeed}
        onSingleStep={vi.fn()}
        onResetSeed={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Duraklat/i }));
    expect(onPause).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "5x Hız" }));
    expect(onSpeed).toHaveBeenCalledWith(5);

    const onApplyDelta = vi.fn();
    const onApplySnapshot = vi.fn();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          action?: string;
          seed?: number;
        };
        if (body.action === "step") {
          return new Response(
            JSON.stringify({
              control: { paused: true, speed_multiplier: 2, tick: 5, seed: 42 },
              delta: { type: "delta", tick: 5, vehicles: [SAMPLE_VEHICLE], stations: [] },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            control: {
              paused: false,
              speed_multiplier: 1,
              tick: 0,
              seed: body.seed ?? 77,
            },
            snapshot: {
              type: "snapshot",
              tick: 0,
              demo_mode: true,
              vehicles: [SAMPLE_VEHICLE],
              stations: SAMPLE_STATIONS,
            },
          }),
          { status: 200 },
        );
      });

    render(
      <TelemetryAnalyticsPanel
        tick={4}
        demoMode={true}
        vehicles={[SAMPLE_VEHICLE]}
        stations={SAMPLE_STATIONS}
        activeVehicleId="veh-1"
        strategy="fastest"
        routePlan={SAMPLE_ROUTE}
        onApplyDelta={onApplyDelta}
        onApplySnapshot={onApplySnapshot}
      />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: /Tek Adım/i })[1]);
    await waitFor(() => expect(onApplyDelta).toHaveBeenCalledTimes(1));

    const seedInputs = screen.getAllByLabelText(/Simülasyon tohum değeri/i);
    fireEvent.change(seedInputs[1], { target: { value: "77" } });
    fireEvent.click(screen.getAllByRole("button", { name: /Seed Sıfırla/i })[1]);
    await waitFor(() => expect(onApplySnapshot).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
