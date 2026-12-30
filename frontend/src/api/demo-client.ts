import {
  GuidedDemoPresetInfoSchema,
  GuidedDemoRunRequestSchema,
  GuidedDemoRunResponseSchema,
  type GuidedDemoPresetId,
  type GuidedDemoPresetInfo,
  type GuidedDemoRunResponse,
} from "../schemas/demo";

export const DEFAULT_GUIDED_PRESETS: readonly GuidedDemoPresetInfo[] = [
  {
    preset_id: "normal_cruise",
    step_number: 1,
    title: "1. Normal Koridor Seyri",
    subtitle: "Dengeli batarya ve açık havada İstanbul–Ankara çok kriterli rota önerisi",
    default_vehicle_id: "veh-1",
    strategy: "fastest",
    highlights: [
      "Tohumlu (Seed 42) deterministik koridor başlangıcı",
      "En Hızlı stratejide ≥3 alternatif istasyon puanlaması ve XAI gerekçe",
      "CC-CV (%80 tapering) şarj eğrisi ve koridor SoC/rakım profili",
    ],
  },
  {
    preset_id: "bolu_critical_battery",
    step_number: 2,
    title: "2. Bolu Dağı Kritik Batarya (%14 SoC)",
    subtitle:
      "Soğuk/eğimli tırmanışta ani batarya düşüşü ve En Güvenli (%5 tampon) replan",
    default_vehicle_id: "veh-2",
    strategy: "safe",
    highlights: [
      "Başlangıç En Hızlı planından sonra batarya %14 SoC kritik eşiğine düşürülür",
      "En Güvenli stratejiyle %5 batarya emniyet tabanını koruyan yeni durak seçilir",
      "Eski vs yeni plan süre/maliyet/güvenlik farkı ve denetim günlüğü kaydı",
    ],
  },
  {
    preset_id: "target_station_fault_replan",
    step_number: 3,
    title: "3. Hedef İstasyon Arızası & Anlık Replan",
    subtitle:
      "Önerilen birincil şarj istasyonu arızalandığında ≤5 sn otomatik alternatif",
    default_vehicle_id: "veh-1",
    strategy: "fastest",
    highlights: [
      "Birincil önerilen şarj istasyonunun tüm soketleri arızalı (faulted) duruma geçer",
      "Arızalı durak dışlanarak en yakın yüksek güçlü alternatif ≤5 sn içinde atanır",
      "Harita eski/yeni rota karşılaştırması ve değiştirilemez SQLite denetim kaydı",
    ],
  },
];

export async function fetchGuidedDemoPresets(): Promise<GuidedDemoPresetInfo[]> {
  const response = await fetch("/api/demo/presets");
  if (!response.ok) {
    throw new Error(`Demo senaryoları alınamadı (${response.status})`);
  }
  const raw: unknown = await response.json();
  return GuidedDemoPresetInfoSchema.array().parse(raw);
}

export async function runGuidedDemoPreset(
  presetId: GuidedDemoPresetId,
  seed = 42,
): Promise<GuidedDemoRunResponse> {
  const body = GuidedDemoRunRequestSchema.parse({ preset_id: presetId, seed });
  const response = await fetch("/api/demo/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Rehberli demo çalıştırılamadı (${response.status})`);
  }
  const raw: unknown = await response.json();
  return GuidedDemoRunResponseSchema.parse(raw);
}
