import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VehicleCard } from "../components/VehicleCard";
import { ScenarioPanel } from "../features/ScenarioPanel";
import { clusterStations } from "../lib/clustering";
import { applyDelta, applySnapshot } from "../lib/live-state";
import type { Station, Vehicle } from "../schemas/common";

const SAMPLE_VEHICLES: Vehicle[] = [
  {
    id: "veh-1",
    name: "Araç #1",
    lat: 40.98,
    lon: 29.12,
    battery_soc: 14.5,
    battery_capacity_kwh: 88.5,
    speed_kmh: 92,
    slope_pct: 1.5,
    ambient_temp_c: 18,
    destination_lat: 39.92,
    destination_lon: 32.85,
  },
];

const SAMPLE_STATIONS: Station[] = [
  {
    id: "st-1",
    name: "Kadıköy Şarj #1",
    lat: 40.99,
    lon: 29.05,
    status: "available",
    connectors: [
      { id: "c-1", connector_type: "CCS2", max_power_kw: 180, status: "available" },
    ],
    queue_count: 0,
    price_per_kwh: 8.5,
  },
  {
    id: "st-2",
    name: "Ataşehir Şarj #2",
    lat: 40.995,
    lon: 29.08,
    status: "occupied",
    connectors: [
      { id: "c-2", connector_type: "CCS2", max_power_kw: 120, status: "occupied" },
    ],
    queue_count: 2,
    price_per_kwh: 8.9,
  },
];

describe("Faz 2 kümeleme, delta birleştirme ve UI bileşenleri", () => {
  it("düşük zoom seviyesinde yakın istasyonları kümeler, yüksek zoom'da ayırır", () => {
    const lowZoom = clusterStations(SAMPLE_STATIONS, 7);
    expect(lowZoom).toHaveLength(1);
    expect(lowZoom[0].stations).toHaveLength(2);
    expect(lowZoom[0].dominantStatus).toBe("available");

    const highZoom = clusterStations(SAMPLE_STATIONS, 11);
    expect(highZoom).toHaveLength(2);
  });

  it("snapshot üzerine delta mesajını yalnızca değişen kayıtlarla uygular", () => {
    const base = applySnapshot({
      type: "snapshot",
      tick: 0,
      demo_mode: true,
      vehicles: SAMPLE_VEHICLES,
      stations: SAMPLE_STATIONS,
    });
    const updated = applyDelta(base, {
      type: "delta",
      tick: 1,
      vehicles: [],
      stations: [{ ...SAMPLE_STATIONS[0], status: "faulted" }],
    });
    expect(updated.tick).toBe(1);
    expect(updated.stations[0].status).toBe("faulted");
    expect(updated.stations[1].status).toBe("occupied");
  });

  it("VehicleCard kritik batarya etiketini renk + ikon + metin olarak sunar", () => {
    const onSelect = vi.fn();
    render(
      <VehicleCard vehicle={SAMPLE_VEHICLES[0]} selected={false} onSelect={onSelect} />,
    );
    expect(screen.getByText("Kritik Batarya")).toBeInTheDocument();
    expect(screen.getByText("%14.5")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Haritada Odakla/i }));
    expect(onSelect).toHaveBeenCalledWith("veh-1");
  });

  it("ScenarioPanel tetikleme butonlarıyla doğru senaryoyu gönderir", async () => {
    const onTrigger = vi.fn().mockResolvedValue(undefined);
    render(
      <ScenarioPanel
        vehicles={SAMPLE_VEHICLES}
        stations={SAMPLE_STATIONS}
        onTrigger={onTrigger}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Bataryayı Düşür/i }));
    expect(
      await screen.findByText(/Kritik Batarya senaryosu uygulandı/i),
    ).toBeInTheDocument();
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger.mock.calls[0][0].scenario_type).toBe("critical_battery");
  });
});
