import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { DashboardReadyView } from "../features/DashboardReadyView";
import { StationListPanel } from "../features/StationListPanel";
import {
  buildNameLookup,
  formatDuration,
  humanize,
  uniqueRationale,
} from "../lib/labels";
import { describeLocation, locateOnCorridor } from "../lib/location";
import { buildPlannedCharge } from "../lib/planned-charge";
import { filterStations } from "../lib/station-filter";
import { useAuditTrail } from "../hooks/use-audit-trail";
import { useExplainableReplan } from "../hooks/use-explainable-replan";
import {
  REPLAN_TEST_STATIONS as STATIONS,
  REPLAN_TEST_VEHICLES as VEHICLES,
  makeRecommendFixture,
  makeReplanFixture,
  makeScoredFixtures,
} from "./replan-fixtures";

const DATA = { tick: 1, demoMode: true, vehicles: VEHICLES, stations: STATIONS };
const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200 });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Okunur metin ve konum yardımcıları", () => {
  it("teknik kimlik ve terimleri Türkçeleştirir", () => {
    const names = buildNameLookup(VEHICLES, STATIONS);
    expect(humanize("Ajan Şarj Önerisi (safe → st-1)", names)).toBe(
      "Ajan Şarj Önerisi (En Güvenli → Sapanca Hızlı Şarj #1)",
    );
    expect(humanize("Yeni durak: st-2 (fastest stratejisi, güven 0.91).", names)).toBe(
      "Yeni durak: Düzce Otoyol Şarj #2 (En Hızlı stratejisi, güven %91).",
    );
    expect(humanize("SoC %40, hedef %80 SoC.")).toBe("Batarya %40, hedef %80.");
    expect(uniqueRationale(["a", "b", "b", "c"], ["a", undefined])).toEqual(["b", "c"]);
    expect(formatDuration(120)).toBe("2 sa");
  });

  it("koordinatı yaklaşık konuma çevirir", () => {
    expect(locateOnCorridor(40.7273, 31.5102)).toEqual({ place: "Bolu Dağı", km: 240 });
    expect(describeLocation(39.9208, 32.8541)).toBe("Çankaya civarı · 445. km");
    expect(describeLocation(36, 30)).toBe("36.000, 30.000");
  });

  it("şarj eğrisini önerilen durağa hizalar", () => {
    const stop = { ...makeScoredFixtures(true)[0], target_exit_soc_pct: 70 };
    const { charging } = buildPlannedCharge(stop, 20, 0.9);
    const last = charging.curve_points[charging.curve_points.length - 1];
    expect(last.soc_pct).toBe(70);
    expect(last.elapsed_minutes).toBe(stop.charge_minutes);
    expect(charging.estimated_cost_tl).toBe(stop.estimated_cost_tl);
  });
});

describe("İstasyon listesi ve sekmeler", () => {
  it("Türkçe karakterden bağımsız arar, filtreler ve sıralar", () => {
    const base = { query: "", status: "all", sort: "route" } as const;
    expect(filterStations(STATIONS, { ...base, query: "duzce" })).toHaveLength(1);
    expect(filterStations(STATIONS, { ...base, status: "occupied" })[0].id).toBe("st-3");
    expect(filterStations(STATIONS, { ...base, sort: "price" })[0].id).toBe("st-3");
    expect(filterStations(STATIONS, { ...base, sort: "power" })[0].id).toBe("st-2");
  });

  it("boş sonucu gösterir ve istasyonu haritaya yönlendirir", () => {
    const onShow = vi.fn();
    render(<StationListPanel stations={STATIONS} onShowOnMap={onShow} />);
    fireEvent.click(screen.getByRole("button", { name: /Sapanca.*haritada göster/ }));
    expect(onShow).toHaveBeenCalledWith(STATIONS[0]);
    fireEvent.click(screen.getByRole("button", { name: /Arızalı/ }));
    expect(screen.getByText(/eşleşen istasyon bulunamadı/)).toBeInTheDocument();
  });

  it("sekmeler arasında klavyeyle gezinir ve araçtan haritaya döner", async () => {
    const onSelect = vi.fn();
    render(
      <DashboardReadyView
        data={DATA}
        selectedVehicleId={null}
        onSelectVehicle={onSelect}
        onTriggerScenario={vi.fn()}
      />,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Genel Bakış" }), { key: "End" });
    expect(
      await screen.findByText(/Henüz kaydedilmiş denetim olayı yok/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Filo ve İstasyonlar" }));
    fireEvent.click(screen.getByRole("button", { name: /Haritada göster/ }));
    expect(onSelect).toHaveBeenCalledWith("veh-1");
    expect(screen.getByRole("tab", { name: "Genel Bakış" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

describe("Bağlantı, tema ve plan akışı", () => {
  it("tema tercihini hatırlar", () => {
    const first = render(<App initialState="empty" autoConnect={false} />);
    fireEvent.click(screen.getByRole("button", { name: /Koyu temaya geç/ }));
    first.unmount();
    render(<App initialState="empty" autoConnect={false} />);
    expect(screen.getByRole("button", { name: /Açık temaya geç/ })).toBeInTheDocument();
  });

  it("sunucuya ulaşılamazsa hata gösterir ve yeniden bağlanır", async () => {
    vi.stubGlobal(
      "WebSocket",
      class {
        close(): void {}
      },
    );
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("fail"));
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Sunucuya bağlanılamadı/);
    fetchMock.mockImplementation(async () =>
      json({ type: "snapshot", tick: 0, demo_mode: false, vehicles: [], stations: [] }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Yeniden Bağlan/ }));
    expect(
      await screen.findByText(/Henüz aktif simülasyon verisi yok/),
    ).toBeInTheDocument();
  });

  it("demo sürerken ikinci planlama başlatmaz, sıfırlamada planı yeniler", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => json(makeRecommendFixture()));
    const { result, rerender } = renderHook(
      ({ stations }) =>
        useExplainableReplan({
          vehicles: VEHICLES,
          stations,
          selectedVehicleId: null,
          autoInitialize: true,
        }),
      { initialProps: { stations: STATIONS } },
    );
    await waitFor(() => expect(result.current.planState).toBe("ready"));
    act(() => result.current.setSuspended(true));
    rerender({
      stations: STATIONS.map((s) =>
        s.id === "st-1" ? { ...s, status: "faulted" as const } : s,
      ),
    });
    act(() => {
      result.current.applyGuidedOutcome({
        vehicle: VEHICLES[0],
        stations: STATIONS,
        initialRecommendation: makeRecommendFixture(),
        replanResult: makeReplanFixture(),
        latencyMs: 10,
      });
      result.current.setSuspended(false);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.activePlan?.trigger).not.toBeNull();
    rerender({ stations: STATIONS });
    act(() => result.current.resetPlan());
    await waitFor(() => expect(result.current.activePlan?.trigger).toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("karar geçmişi yenilenirken listeyi ve seçili adımı korur", async () => {
    const event = (id: number): object => ({
      id,
      created_at: "2026-12-27T07:15:10Z",
      tick: id,
      seed: 42,
      category: "simulation_reset",
      severity: "info",
      event_type: "seed_reset",
      is_fallback: true,
      prompt_injection_blocked: false,
      title: "Sıfırlama",
      summary: "Simülasyon sıfırlandı",
      rationale: [],
      top_candidates: [],
      integrity_sha256: "a".repeat(64),
    });
    let ids = [2, 1];
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      json({ total: ids.length, seed: 42, tick: 1, events: ids.map(event) }),
    );
    const { result, rerender } = renderHook(
      ({ s }) => useAuditTrail(null, null, s, true),
      { initialProps: { s: "a" } },
    );
    await waitFor(() => expect(result.current.replayIndex).toBe(1));
    act(() => result.current.setReplayIndex(0));
    ids = [3, 2, 1];
    rerender({ s: "b" });
    expect(result.current.viewState).toBe("ready");
    await waitFor(() => expect(result.current.events).toHaveLength(3));
    expect(result.current.replayIndex).toBe(0);
  });
});
