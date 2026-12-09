import { useState } from "react";
import { AlertOctagon, BatteryWarning, RotateCcw } from "lucide-react";
import type { Scenario, ScenarioType, Station, Vehicle } from "../lib/schemas";

export interface ScenarioPanelProps {
  vehicles: Vehicle[];
  stations: Station[];
  onTrigger: (scenario: Scenario) => Promise<void>;
}

export function ScenarioPanel({
  vehicles,
  stations,
  onTrigger,
}: ScenarioPanelProps): JSX.Element {
  const [vehicleId, setVehicleId] = useState<string>(vehicles[0]?.id ?? "");
  const [stationId, setStationId] = useState<string>(stations[0]?.id ?? "");
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string>("");

  const handleAction = async (type: ScenarioType, label: string): Promise<void> => {
    setBusy(true);
    setFeedback("");
    const targetVeh = vehicleId || vehicles[0]?.id || null;
    const targetSt = stationId || stations[0]?.id || null;
    try {
      await onTrigger({
        id: `sc-${type}-${Date.now()}`,
        scenario_type: type,
        seed: 42,
        target_vehicle_id: targetVeh,
        target_station_id: targetSt,
        battery_drop_to_soc: type === "critical_battery" ? 12 : null,
      });
      setFeedback(`${label} senaryosu uygulandı.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Senaryo tetiklenemedi";
      setFeedback(`Hata: ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Demo senaryo tetikleme paneli"
      className="rounded-xl border border-slate-200 bg-panel p-5 shadow-sm dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Senaryo Tetikleme Paneli (DEMO_MODE)</h2>
          <p className="text-xs text-muted">
            Kontrollü anomali oluşturup canlı harita ve kart güncellemelerini izleyin.
          </p>
        </div>
        {feedback && (
          <p aria-live="polite" className="text-xs font-semibold text-accent">
            {feedback}
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold">
          <span>Hedef Araç</span>
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-surface px-3 text-sm dark:border-slate-700"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} (%{v.battery_soc.toFixed(0)})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold">
          <span>Hedef İstasyon</span>
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-surface px-3 text-sm dark:border-slate-700"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.status})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAction("critical_battery", "Kritik Batarya")}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
        >
          <BatteryWarning className="h-4 w-4" aria-hidden="true" />
          <span>Bataryayı Düşür (%12)</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAction("station_fault", "İstasyon Arızası")}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
        >
          <AlertOctagon className="h-4 w-4" aria-hidden="true" />
          <span>İstasyonu Arızala</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAction("normal", "Normal Durum")}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Normale Döndür</span>
        </button>
      </div>
    </section>
  );
}
