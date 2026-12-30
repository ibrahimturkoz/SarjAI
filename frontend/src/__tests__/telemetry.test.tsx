import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CcCvChargingChart } from "../components/CcCvChargingChart";
import { CorridorSocElevationChart } from "../components/CorridorSocElevationChart";
import { SimulationControlBar } from "../components/SimulationControlBar";
import { TelemetryAnalyticsPanel } from "../features/TelemetryAnalyticsPanel";
import { SAMPLE_ROUTE, SAMPLE_STATIONS, SAMPLE_VEHICLE } from "./telemetry-fixtures";
import {
  buildCorridorElevationPoints,
  buildLocalCcCvEstimate,
} from "../lib/telemetry-curves";
import { useSimulationControl } from "../hooks/use-simulation-control";
import { makeScoredFixtures } from "./replan-fixtures";

function ControlHarness({
  onApplyDelta,
  onApplySnapshot,
}: {
  onApplyDelta: () => void;
  onApplySnapshot: () => void;
}): JSX.Element {
  const sim = useSimulationControl({
    tick: 4,
    autoSyncBackend: false,
    onApplyDelta,
    onApplySnapshot,
  });
  return (
    <SimulationControlBar
      control={sim.control}
      demoMode={true}
      onTogglePause={sim.togglePause}
      onSelectSpeed={sim.selectSpeed}
      onSingleStep={sim.singleStep}
      onResetSeed={sim.resetSeed}
    />
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Faz 7 saf SVG telemetri grafikleri ve simülasyon kontrol çubuğu", () => {
  it("CcCvChargingChart %80 yavaşlama noktasını ve erişilebilir özeti sunar", () => {
    const estimate = buildLocalCcCvEstimate(SAMPLE_VEHICLE, 180, 8.6, 95);
    render(
      <CcCvChargingChart
        charging={estimate}
        currentSocPct={24}
        targetSocPct={95}
        connectorPowerKw={180}
      />,
    );
    expect(
      screen.getByRole("img", { name: /%80 yavaşlama noktasında/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/%80 · \d+ kW/)).toBeInTheDocument();
    expect(screen.getByText(/Verileri tablo olarak göster/i)).toBeInTheDocument();
  });

  it("CorridorSocElevationChart şarj durağını ve rakım profilini çizer", () => {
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
      name: /batarya ve rakım profili \(En Hızlı\)/i,
    });
    expect(svg).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/Bolu Highway DC.*%22→%80/i),
    );
    expect(screen.getByText(/1 şarj durağı/i)).toBeInTheDocument();
    expect(screen.getByText("%22→%80")).toBeInTheDocument();
  });

  it("grafikler yükleniyor ve hata durumlarını gösterir", () => {
    const { rerender } = render(
      <CcCvChargingChart
        state="loading"
        charging={null}
        currentSocPct={0}
        targetSocPct={90}
        connectorPowerKw={180}
      />,
    );
    expect(screen.getByText(/Şarj eğrisi hesaplanıyor/i)).toBeInTheDocument();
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

  it("analiz paneli yolculuk özetini ve önerilen durağın şarj değerlerini gösterir", () => {
    const stop = makeScoredFixtures(true)[0];
    render(
      <TelemetryAnalyticsPanel
        vehicles={[SAMPLE_VEHICLE]}
        stations={SAMPLE_STATIONS}
        activeVehicleId="veh-1"
        strategy="fastest"
        routePlan={{ ...SAMPLE_ROUTE, warning: "Menzil sınırda" }}
        recommendedStop={stop}
      />,
    );
    expect(screen.getByText("447 km")).toBeInTheDocument();
    expect(screen.getByText("4 sa 34 dk")).toBeInTheDocument();
    expect(screen.getByText("Menzil sınırda")).toBeInTheDocument();
    expect(screen.getByText(/ayrıca hesaplanır/)).toBeInTheDocument();
    expect(screen.getByText(/Önerilen durak: Sapanca Hızlı Şarj #1/)).toBeInTheDocument();
    expect(screen.getByText(/21.0 dk · 340 TL/)).toBeInTheDocument();
  });

  it("SimulationControlBar hız, duraklatma, adım ve sıfırlama komutlarını iletir", async () => {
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
        const control = {
          paused: true,
          speed_multiplier: 2,
          tick: 5,
          seed: body.seed ?? 42,
        };
        const payload =
          body.action === "step"
            ? {
                control,
                delta: {
                  type: "delta",
                  tick: 5,
                  vehicles: [SAMPLE_VEHICLE],
                  stations: [],
                },
              }
            : {
                control,
                snapshot: {
                  type: "snapshot",
                  tick: 0,
                  demo_mode: true,
                  vehicles: [SAMPLE_VEHICLE],
                  stations: SAMPLE_STATIONS,
                },
              };
        return new Response(JSON.stringify(payload), { status: 200 });
      });

    render(
      <ControlHarness onApplyDelta={onApplyDelta} onApplySnapshot={onApplySnapshot} />,
    );
    fireEvent.click(screen.getAllByRole("button", { name: /Tek Adım/i })[1]);
    await waitFor(() => expect(onApplyDelta).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getAllByLabelText(/Simülasyon tohum değeri/i)[1], {
      target: { value: "77" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: /Simülasyonu Sıfırla/i })[1]);
    await waitFor(() => expect(onApplySnapshot).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
