import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StrategySelector } from "../components/StrategySelector";
import { DashboardReadyView } from "../features/DashboardReadyView";
import { XaiExplainPanel } from "../features/XaiExplainPanel";
import type { ActiveExplainPlan } from "../lib/agent-client";
import type { Station } from "../lib/schemas";
import {
  REPLAN_TEST_STATIONS,
  REPLAN_TEST_VEHICLES,
  makeRecommendFixture,
  makeReplanFixture,
} from "./replan-fixtures";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Faz 6 Strateji Seçici, Kademeli XAI Paneli ve Canlı Replan", () => {
  it("StrategySelector klavye yön tuşları ve tıklama ile erişilebilir seçim yapar", () => {
    const onChange = vi.fn();
    render(<StrategySelector value="fastest" onChange={onChange} />);
    const fastRadio = screen.getByRole("radio", { name: /En Hızlı/i });
    expect(fastRadio).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(fastRadio, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("economical");

    fireEvent.click(screen.getByRole("radio", { name: /En Güvenli/i }));
    expect(onChange).toHaveBeenCalledWith("safe");
  });

  it("XaiExplainPanel 3 katmanlı (özet → puan tablosu → düşünme adımları) kademeli açılır", () => {
    const replanRes = makeReplanFixture();
    const activePlan: ActiveExplainPlan = {
      vehicleId: "veh-1",
      strategy: "fastest",
      eventType: "station_fault",
      recommendation: replanRes.recommendation,
      scoredCandidates: replanRes.scored_candidates,
      reasoningSteps: replanRes.reasoning_steps,
      toolCalls: [],
      routePlan: null,
      trigger: replanRes.trigger,
      comparison: replanRes.comparison,
      previousWaypoints: replanRes.previous_waypoints,
      previousStationId: "st-1",
      baselineVehicleSoc: 48,
      baselineStationQueue: 0,
      latencyMs: 38,
    };

    render(
      <XaiExplainPanel
        vehicles={REPLAN_TEST_VEHICLES}
        activeVehicleId="veh-1"
        strategy="fastest"
        planState="ready"
        activePlan={activePlan}
        anomalyAlert="Anomali algılandı: Sapanca Hızlı Şarj #1 arızalandı"
        errorMessage={null}
        onSelectVehicle={vi.fn()}
        onSelectStrategy={vi.fn()}
        onManualReplan={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/Önerilen Şarj Durağı: Düzce Otoyol Şarj #2/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Yeniden Planlama Gerekçesi: Hedef İstasyon Arızası/i),
    ).toBeInTheDocument();

    const tableToggle = screen.getByRole("button", {
      name: /2\. Katman: Alternatif Puan Tablosu/i,
    });
    const stepsToggle = screen.getByRole("button", {
      name: /3\. Katman: Düşünme Zinciri Adımları/i,
    });
    expect(tableToggle).toHaveAttribute("aria-expanded", "false");
    expect(stepsToggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(tableToggle);
    expect(tableToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Önceki Durak")).toBeInTheDocument();

    fireEvent.click(stepsToggle);
    expect(stepsToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Tetikleyici Analizi")).toBeInTheDocument();
  });

  it("hedef istasyon arızalandığında otomatik yeniden planlar ve eski/yeni rotayı gösterir", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = url.includes("/replan") ? makeReplanFixture() : makeRecommendFixture();
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { rerender } = render(
      <DashboardReadyView
        data={{
          tick: 1,
          demoMode: true,
          vehicles: REPLAN_TEST_VEHICLES,
          stations: REPLAN_TEST_STATIONS,
        }}
        selectedVehicleId="veh-1"
        onSelectVehicle={vi.fn()}
        onTriggerScenario={vi.fn()}
        autoInitializePlan={true}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Önerilen Şarj Durağı: Sapanca Hızlı Şarj #1/i),
      ).toBeInTheDocument();
    });

    const faultedStations: Station[] = REPLAN_TEST_STATIONS.map((st) =>
      st.id === "st-1" ? { ...st, status: "faulted" } : st,
    );
    rerender(
      <DashboardReadyView
        data={{
          tick: 2,
          demoMode: true,
          vehicles: REPLAN_TEST_VEHICLES,
          stations: faultedStations,
        }}
        selectedVehicleId="veh-1"
        onSelectVehicle={vi.fn()}
        onTriggerScenario={vi.fn()}
        autoInitializePlan={true}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Önerilen Şarj Durağı: Düzce Otoyol Şarj #2/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("status")).toHaveTextContent(/Anomali algılandı/i);
    expect(
      await screen.findByText(/Yeni Önerilen Rota \(Düz Çizgi\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Eski Rota \(Kesikli Uyarı Çizgisi\)/i)).toBeInTheDocument();
  });
});
