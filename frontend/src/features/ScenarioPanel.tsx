import { useState } from "react";
import {
  AlertOctagon,
  BatteryWarning,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
} from "lucide-react";
import { CardHeader, ErrorNotice } from "../components/ui";
import { STATUS_LABELS, errorText } from "../lib/labels";
import type { Scenario, ScenarioType, Station, Vehicle } from "../schemas/common";

export interface ScenarioPanelProps {
  vehicles: Vehicle[];
  stations: Station[];
  onTrigger: (scenario: Scenario) => Promise<void>;
  defaultVehicleId?: string;
  defaultStationId?: string | null;
}

const ACTIONS = [
  {
    type: "critical_battery",
    label: "Kritik Batarya",
    text: "Bataryayı Düşür (%12)",
    Icon: BatteryWarning,
    cls: "btn border-transparent bg-rose-700 text-white hover:bg-rose-800",
  },
  {
    type: "station_fault",
    label: "İstasyon Arızası",
    text: "İstasyonu Arızala",
    Icon: AlertOctagon,
    cls: "btn border-transparent bg-amber-700 text-white hover:bg-amber-800",
  },
  {
    type: "normal",
    label: "Normal Durum",
    text: "Normale Döndür",
    Icon: RotateCcw,
    cls: "btn",
  },
] as const;

function TargetSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  options: { id: string; text: string }[];
}): JSX.Element {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ScenarioPanel({
  vehicles,
  stations,
  onTrigger,
  defaultVehicleId,
  defaultStationId,
}: ScenarioPanelProps): JSX.Element {
  const [pickedVehicle, setPickedVehicle] = useState<string | null>(null);
  const [pickedStation, setPickedStation] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const resolve = (
    items: { id: string }[],
    ...ids: (string | null | undefined)[]
  ): string =>
    ids.find((id): id is string => !!id && items.some((i) => i.id === id)) ??
    items[0]?.id ??
    "";
  const vehicleId = resolve(vehicles, pickedVehicle, defaultVehicleId);
  const stationId = resolve(stations, pickedStation, defaultStationId);

  const handleAction = async (type: ScenarioType, label: string): Promise<void> => {
    setBusy(true);
    setFeedback(null);
    // Arızalanan durak öneriden düşse de geri alınabilmesi için seçim sabitlenir.
    if (type === "station_fault") setPickedStation(stationId);
    try {
      await onTrigger({
        id: `sc-${type}-${Date.now()}`,
        scenario_type: type,
        seed: 42,
        target_vehicle_id: vehicleId || null,
        target_station_id: stationId || null,
        battery_drop_to_soc: type === "critical_battery" ? 12 : null,
      });
      setFeedback({ ok: true, text: `${label} senaryosu uygulandı.` });
    } catch (err) {
      setFeedback({ ok: false, text: errorText(err, "Senaryo uygulanamadı") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Demo senaryo tetikleme paneli" className="card space-y-4 p-5">
      <CardHeader
        icon={FlaskConical}
        title="Olay oluştur"
        subtitle="Bir sorun yaratıp sistemin tepkisini izleyin"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TargetSelect
          label="Hedef araç"
          value={vehicleId}
          onChange={setPickedVehicle}
          options={vehicles.map((v) => ({
            id: v.id,
            text: `${v.name} · %${v.battery_soc.toFixed(0)}`,
          }))}
        />
        <TargetSelect
          label="Hedef istasyon"
          value={stationId}
          onChange={setPickedStation}
          options={stations.map((s) => ({
            id: s.id,
            text: `${s.name} · ${STATUS_LABELS[s.status]}`,
          }))}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ type, label, text, Icon, cls }) => (
          <button
            key={type}
            type="button"
            disabled={busy}
            onClick={() => void handleAction(type, label)}
            className={cls}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{text}</span>
          </button>
        ))}
      </div>
      {feedback?.ok && (
        <p
          aria-live="polite"
          className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {feedback.text}
        </p>
      )}
      {feedback && !feedback.ok && <ErrorNotice text={feedback.text} />}
    </section>
  );
}
