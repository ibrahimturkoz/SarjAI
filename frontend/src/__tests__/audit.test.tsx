import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuditTimelinePanel } from "../features/AuditTimelinePanel";
import {
  AuditEventRecordSchema,
  TripAuditReportSchema,
  type AuditEventRecord,
} from "../lib/audit-schemas";
import type { Vehicle } from "../lib/schemas";

const SAMPLE_VEHICLES: Vehicle[] = [
  {
    id: "veh-1",
    name: "Araç #1",
    lat: 40.98,
    lon: 29.15,
    battery_soc: 18,
    battery_capacity_kwh: 88.5,
    speed_kmh: 102,
    slope_pct: 2.1,
    ambient_temp_c: 18,
    destination_lat: 39.92,
    destination_lon: 32.85,
  },
];

const SAMPLE_AUDIT_EVENTS: AuditEventRecord[] = [
  {
    id: 2,
    created_at: "2026-12-27T07:15:10Z",
    tick: 6,
    seed: 42,
    category: "agent_replan",
    severity: "critical",
    event_type: "station_fault",
    vehicle_id: "veh-1",
    station_id: "st-bolu-2",
    previous_station_id: "st-bolu-1",
    strategy: "safe",
    confidence: 0.91,
    is_fallback: true,
    prompt_injection_blocked: true,
    title: "Yeniden Planlama (station_fault → st-bolu-2)",
    summary: "Arızalanan Bolu #1 yerine Bolu #2 güvenli durak olarak seçildi.",
    rationale: ["Önceki durak arızalandı", "Yeni durak %5 batarya tamponunu koruyor"],
    top_candidates: [
      {
        station_id: "st-bolu-2",
        station_name: "Bolu Highway DC #2",
        composite_score: 89.4,
        total_minutes: 31.5,
        estimated_cost_tl: 342.0,
        arrival_soc_pct: 14.5,
      },
    ],
    integrity_sha256: "a".repeat(64),
  },
  {
    id: 1,
    created_at: "2026-12-27T07:14:00Z",
    tick: 2,
    seed: 42,
    category: "scenario_trigger",
    severity: "warning",
    event_type: "high_congestion",
    vehicle_id: "veh-1",
    station_id: "st-bolu-1",
    previous_station_id: null,
    strategy: null,
    confidence: null,
    is_fallback: true,
    prompt_injection_blocked: false,
    title: "Yüksek Yoğunluk Senaryosu Tetiklendi",
    summary: "Adım #2 (Seed 42) · Hedef istasyon: st-bolu-1",
    rationale: ["Deterministik senaryo kodu: high_congestion"],
    top_candidates: [],
    integrity_sha256: "b".repeat(64),
  },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Faz 8 Karar Geçmişi Denetim Günlüğü ve Sefer Raporu UI", () => {
  it("boş durumu, zaman çizelgesini, adım adım replay kontrolünü ve gerekçe açılımını sunar", () => {
    const { rerender } = render(
      <AuditTimelinePanel
        vehicles={SAMPLE_VEHICLES}
        activeVehicleId="veh-1"
        refreshSignal="0:none"
        initialEvents={[]}
      />,
    );
    expect(screen.getByText(/Henüz kaydedilmiş denetim olayı yok/i)).toBeInTheDocument();

    rerender(
      <AuditTimelinePanel
        vehicles={SAMPLE_VEHICLES}
        activeVehicleId="veh-1"
        refreshSignal="6:replan-1"
        initialEvents={SAMPLE_AUDIT_EVENTS}
      />,
    );

    expect(
      screen.getAllByText(
        /Yeniden Planlama \(Hedef İstasyon Arızası → Bolu Highway DC #2\)/i,
      ),
    ).toHaveLength(2);
    expect(screen.getByText(/Enjeksiyon Engellendi/i)).toBeInTheDocument();
    expect(screen.getByText(/Adım adım inceleme · Olay 2 \/ 2/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Önceki denetim olayı/i }));
    expect(screen.getByText(/Adım adım inceleme · Olay 1 \/ 2/i)).toBeInTheDocument();

    const detailButtons = screen.getAllByRole("button", { name: /Gerekçe/i });
    expect(detailButtons.length).toBeGreaterThan(0);
    const firstDetailButton = detailButtons[0];
    if (firstDetailButton) {
      fireEvent.click(firstDetailButton);
    }
    expect(
      screen.getByText(/Yeni durak %5 batarya tamponunu koruyor/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Bolu Highway DC #2 · 89.4 puan/i)).toBeInTheDocument();
  });

  it("Sefer Raporunu İndir (.md ve .json) uçlarını doğrular ve hata durumunu gösterir", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("format=md")) {
        return new Response(
          "# ŞarjAI Sefer Karar ve Anomali Denetim Raporu\n\n## Yönetici Özeti\n",
          {
            status: 200,
            headers: {
              "Content-Type": "text/markdown; charset=utf-8",
              "Content-Disposition":
                'attachment; filename="sarjai-sefer-raporu-seed42.md"',
            },
          },
        );
      }
      if (url.includes("format=json")) {
        return new Response(
          JSON.stringify({
            report_version: "1.0",
            generated_at: "2026-12-27T07:16:00Z",
            seed: 42,
            active_tick: 6,
            vehicle_filter: null,
            summary: {
              total_events: 2,
              scenario_count: 1,
              recommendation_count: 0,
              replan_count: 1,
              critical_count: 1,
              fallback_decision_count: 1,
              blocked_injection_count: 1,
              mean_confidence: 0.91,
            },
            events: SAMPLE_AUDIT_EVENTS,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Content-Disposition":
                'attachment; filename="sarjai-sefer-raporu-seed42.json"',
            },
          },
        );
      }
      return new Response("Sunucu hatası", { status: 500 });
    });

    render(
      <AuditTimelinePanel
        vehicles={SAMPLE_VEHICLES}
        activeVehicleId="veh-1"
        refreshSignal="6:replan-1"
        initialEvents={SAMPLE_AUDIT_EVENTS}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Sefer Raporunu İndir \(\.md\)/i }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        /sarjai-sefer-raporu-seed42\.md/i,
      ),
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Sefer Raporunu İndir \(\.json\)/i }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        /sarjai-sefer-raporu-seed42\.json/i,
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: /Denetim günlüğünü yenile/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Denetim günlüğü alınamadı/i),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("TripAuditReport Zod şemasını doğrular ve sızmış sır kalıbını reddeder", () => {
    const valid = TripAuditReportSchema.safeParse({
      report_version: "1.0",
      generated_at: "2026-12-27T07:20:00Z",
      seed: 42,
      active_tick: 8,
      vehicle_filter: null,
      summary: {
        total_events: 2,
        scenario_count: 1,
        recommendation_count: 0,
        replan_count: 1,
        critical_count: 1,
        fallback_decision_count: 1,
        blocked_injection_count: 1,
        mean_confidence: 0.91,
      },
      events: SAMPLE_AUDIT_EVENTS,
    });
    expect(valid.success).toBe(true);

    const leaked = AuditEventRecordSchema.safeParse({
      ...SAMPLE_AUDIT_EVENTS[0],
      summary: "Sızan anahtar sk-secret1234567890",
    });
    expect(leaked.success).toBe(false);
  });
});
