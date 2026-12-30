import type { ReplanTriggerReason } from "../schemas/agent";
import type { GuidedDemoPresetId } from "../schemas/demo";
import type { OperationalStatus, RoutingStrategy } from "../schemas/common";

export const STATUS_LABELS: Record<OperationalStatus, string> = {
  available: "Müsait",
  occupied: "Dolu",
  faulted: "Arızalı",
};

export const STRATEGY_LABELS: Record<RoutingStrategy, string> = {
  fastest: "En Hızlı",
  economical: "En Ekonomik",
  safe: "En Güvenli",
};

export const REASON_LABELS: Record<ReplanTriggerReason, string> = {
  station_fault: "Hedef İstasyon Arızası",
  high_congestion: "Yüksek Kuyruk Yoğunluğu",
  critical_battery: "Kritik Batarya",
  battery_deviation: "Batarya Sapması",
  eta_delay: "Varış Gecikmesi",
  strategy_change: "Strateji Değişimi",
  manual_request: "Manuel Yeniden Planlama",
};

export const DEMO_COPY: Record<GuidedDemoPresetId, { title: string; hint: string }> = {
  normal_cruise: {
    title: "Normal Seyir",
    hint: "Açık havada en hızlı şarj önerisi",
  },
  bolu_critical_battery: {
    title: "Bolu Dağı'nda Kritik Batarya",
    hint: "Batarya %14'e düşer, güvenli durak seçilir",
  },
  target_station_fault_replan: {
    title: "İstasyon Arızası",
    hint: "Hedef durak arızalanır, rota yenilenir",
  },
};

const LAYER_LABELS: Record<string, string> = {
  simulator: "Simülasyon",
  agent: "Karar motoru",
  scenario: "Senaryo",
  replan: "Yeniden planlama",
  telemetry_audit: "Analiz ve kayıt",
};

export function layerLabel(layer: string): string {
  return Object.hasOwn(LAYER_LABELS, layer) ? LAYER_LABELS[layer] : layer;
}

const TOKEN_LABELS: Record<string, string> = {
  ...STRATEGY_LABELS,
  ...REASON_LABELS,
  manual_replan: "Manuel Yeniden Planlama",
  seed_reset: "Sıfırlama",
};

const PHRASES: readonly [RegExp, string][] = [
  [/Deterministik senaryo kodu: normal/, "Senaryo: Normal durum"],
  [/Deterministik senaryo kodu:/, "Senaryo:"],
  [/Deterministik başlangıç tohumu:/, "Başlangıç değeri:"],
  [/Simülasyon Tohum Sıfırlama/, "Simülasyon Sıfırlandı"],
  [
    /Deterministik kural tabanlı gerekçe kullanıldı \(LLM kapalı\/fallback; araç: (\d+)\)\./,
    "Gerekçe kural motoruyla üretildi.",
  ],
  [
    /Olay tabanlı LLM (\d+) allowlist araç ve JSON şema kontrolüyle doğrulandı\./,
    "Yapay zekâ yanıtı $1 izinli araç ve şema kontrolüyle doğrulandı.",
  ],
  [/Gerekçe Doğrulama ve Güvenlik Kapısı/, "Gerekçe Doğrulama"],
  [
    /Yol \+ ETA kuyruk \+ CC-CV tapering şarj \+ TL maliyet \+ güvenlik matrisiyle/,
    "Yol, bekleme, şarj süresi, maliyet ve güvenliğe göre",
  ],
  [
    /CC-CV \(%80 diz: (\d+) kW\) telemetri profili ve SQLite denetim izi hazırlandı\./,
    "Şarj analizi hazırlandı ve karar geçmişe kaydedildi.",
  ],
  [/ETA \/ Kuyruk Gecikmesi/g, "Varış / Kuyruk Gecikmesi"],
  [/ SoC CC-CV planı/, " şarj planı"],
  [/\bSoC %/g, "batarya %"],
  [/ SoC(?=[ ,.;)]|$)/g, ""],
  [/\bSeed\b/g, "başlangıç değeri"],
  [/güven ([01]\.\d+)/, "güven %$1"],
  [/(\d)p \|/g, "$1 puan ·"],
  [/(\d)dk \|/g, "$1 dk ·"],
  [/(\d)TL \| güv:/g, "$1 TL · güvenlik "],
  [/\) vs /g, ") / "],
  [/Eski (Plan )?vs Yeni/, "Eski $1ve Yeni"],
  [/km\/s\b/g, "km/sa"],
];

export type NameLookup = ReadonlyMap<string, string>;

export function buildNameLookup(
  ...groups: readonly (readonly { id: string; name: string }[])[]
): NameLookup {
  return new Map(groups.flat().map((item) => [item.id, item.name]));
}

/** Sunucu metinlerindeki teknik kimlik ve terimleri okunur hale getirir. */
export function humanize(text: string, names?: NameLookup): string {
  let out = text;
  for (const [pattern, replacement] of PHRASES) out = out.replace(pattern, replacement);
  out = out
    .replace(/güven %([01]\.\d+)/, (_, v: string) => `güven %${Math.round(+v * 100)}`)
    .replace(/\b(?:veh|st)-[a-z0-9-]*[a-z0-9]\b/g, (id) => names?.get(id) ?? id)
    .replace(/\b[a-z]+(?:_[a-z]+)?\b/g, (token) =>
      Object.hasOwn(TOKEN_LABELS, token) ? TOKEN_LABELS[token] : token,
    );
  return out.startsWith("b") && out !== text && !text.startsWith("b")
    ? `B${out.slice(1)}`
    : out;
}

/** Ekranda zaten görünen cümleleri gerekçe listesinden ayıklar. */
export function uniqueRationale(
  items: string[],
  shown: (string | undefined)[],
): string[] {
  const seen = new Set(shown.filter(Boolean).map((s) => s?.trim()));
  return items.filter((item) => {
    const key = item.trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return `${total} dk`;
  const rest = total % 60;
  return rest === 0 ? `${total / 60} sa` : `${Math.floor(total / 60)} sa ${rest} dk`;
}

export function errorText(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return "Sunucuya ulaşılamadı. Lütfen tekrar deneyin.";
  if (err instanceof Error && err.name !== "ZodError" && err.name !== "SyntaxError") {
    return err.message;
  }
  return fallback;
}
