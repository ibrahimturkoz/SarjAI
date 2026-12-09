# ŞarjAI Veri Şeması Sözleşmesi (`docs/schema.md`)

Bu doküman, Backend (Pydantic v2 — `backend/app/schemas/`) ve Frontend (Zod — `frontend/src/lib/schemas.ts`) katmanları arasındaki ortak veri sözleşmesini tanımlar. Tüm modellerde `extra="forbid"` (bilinmeyen alanların reddi) ve sıkı sınır kontrolleri zorunludur.

---

## 1. Ortak Enum Tipleri

| Tip | Değerler | Açıklama |
|---|---|---|
| `OperationalStatus` | `available`, `occupied`, `faulted` | İstasyon/soket durumu (UI'da renk + ikon + metin ile gösterilir) |
| `ConnectorType` | `CCS2`, `CHAdeMO`, `Type2` | Elektrikli araç şarj soket standardı |
| `ScenarioType` | `normal`, `critical_battery`, `station_fault` | Demo ve simülasyon senaryo tipleri |

---

## 2. `Connector` (Şarj Soketi)

| Alan | Tip | Kısıt | Açıklama |
|---|---|---|---|
| `id` | `str` | 1–64 karakter | Soket benzersiz kimliği |
| `connector_type` | `ConnectorType` | Enum | Soket tipi |
| `max_power_kw` | `float` | `> 0`, `≤ 500` | Maksimum şarj gücü (kW) |
| `status` | `OperationalStatus` | Varsayılan: `available` | Anlık soket durumu |

---

## 3. `Station` (Şarj İstasyonu)

| Alan | Tip | Kısıt | Açıklama |
|---|---|---|---|
| `id` | `str` | 1–64 karakter | İstasyon kimliği |
| `name` | `str` | 1–120 karakter | İstasyon görünen adı |
| `lat`, `lon` | `float` | `[-90, 90]` / `[-180, 180]` | Coğrafi koordinatlar (simüle veri) |
| `status` | `OperationalStatus` | Varsayılan: `available` | İstasyon genel durumu |
| `connectors` | `list[Connector]` | `1–32` eleman | İstasyondaki soket listesi |
| `queue_count` | `int` | `0–100` | Bekleyen araç sayısı |
| `price_per_kwh` | `float` | `0.0–100.0` | Birim enerji fiyatı (TL/kWh) |

---

## 4. `Vehicle` (Elektrikli Araç)

| Alan | Tip | Kısıt | Açıklama |
|---|---|---|---|
| `id` | `str` | 1–64 karakter | Araç kimliği |
| `name` | `str` | 1–120 karakter | Araç etiketi |
| `lat`, `lon` | `float` | `[-90, 90]` / `[-180, 180]` | Anlık konum |
| `battery_soc` | `float` | `0.0–100.0` | Batarya doluluk oranı (%) |
| `battery_capacity_kwh` | `float` | `> 0`, `≤ 300` | Toplam batarya kapasitesi (kWh) |
| `speed_kmh` | `float` | `0.0–250.0` | Anlık hız (km/sa) |
| `slope_pct` | `float` | `-30.0–30.0` | Yol eğimi (%) |
| `ambient_temp_c` | `float` | `-40.0–60.0` | Dış ortam sıcaklığı (°C) |
| `destination_lat`, `destination_lon` | `float` | Geçerli koordinat | Hedef nokta koordinatları |

---

## 5. `Scenario` (Simülasyon / Demo Senaryosu)

| Alan | Tip | Kısıt | Açıklama |
|---|---|---|---|
| `id` | `str` | 1–64 karakter | Senaryo kimliği |
| `scenario_type` | `ScenarioType` | Enum | Tetiklenecek senaryo |
| `seed` | `int` | `0–2147483647` | Tekrarlanabilirlik tohumu (varsayılan `42`) |
| `target_vehicle_id` | `str \| None` | Opsiyonel | Hedef araç kimliği |
| `target_station_id` | `str \| None` | Opsiyonel | Arızalanacak/hedef istasyon kimliği |
| `battery_drop_to_soc` | `float \| None` | `0.0–100.0` | Batarya düşürme hedef yüzdesi |

---

## 6. `Recommendation` ve `StationCandidate` (Ajan Önerisi)

`StationCandidate` her alternatif için `travel_minutes`, `wait_minutes`, `charge_minutes`, `total_minutes` (`≥ 0`) ve `predicted_occupancy` (`0.0–1.0`) alanlarını içerir.

| Alan | Tip | Kısıt | Açıklama |
|---|---|---|---|
| `id` | `str` | 1–64 karakter | Öneri kimliği |
| `vehicle_id` | `str` | 1–64 karakter | Önerinin üretildiği araç |
| `recommended_station_id` | `str` | `alternatives` içinde olmalı | Seçilen en uygun istasyon |
| `summary` | `str` | 1–280 karakter | Tek bakışta karar özeti |
| `rationale` | `list[str]` | `1–10` madde | Açıklanabilir düşünme/gerekçe maddeleri |
| `alternatives` | `list[StationCandidate]` | **En az 2** aday (`2–10`) | Karşılaştırılan istasyon adayları |
| `confidence` | `float` | `0.0–1.0` | Tahmin ve karar güven skoru |
| `is_fallback` | `bool` | Varsayılan: `True` | Kural tabanlı fallback kullanıldı mı? |
| `created_at` | `datetime` | ISO-8601 | Öneri üretim zamanı |
