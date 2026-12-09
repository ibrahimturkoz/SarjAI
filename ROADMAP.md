# ŞarjAI Yol Haritası — 10 Faz / 10 Branch (Kapsamlı Mühendislik Planı)

Toplam: **~86 saat** = **4 hafta kapsamlı geliştirme ve doğrulama**. Her faz kendi branch'inde geliştirilir, kalite kapılarından (`make lint test audit`) geçerek `develop`'a birleşir ve sürüm etiketi (`tag`) alır.

## Genel Bakış
| Faz | Branch | Hafta | Saat | Ana Çıktı | Öncelikli Kriter |
|---|---|---|---|---|---|
| 0 | `phase/0-foundation` | 1 | 4 | Şema + monorepo iskeleti + güvenlik başlıkları + CI | Güvenlik, Modern şablon |
| 1 | `phase/1-simulator` | 1 | 6 | Seed'li araç hareket/batarya ve istasyon simülatörü | Performans |
| 2 | `phase/2-dashboard` | 1 | 12 | Kümelemeli Leaflet harita, WS delta akışı, DEMO paneli | UI/UX, Performans |
| 3 | `phase/3-models` | 2 | 10 | Menzil (v1/v2), **CC-CV DC şarj eğrisi**, doluluk tahmini, TTL önbellek | Fizik, Performans |
| 4 | `phase/4-routing-engine` | 2 | 10 | Çok kriterli koridor rotalama (`En Hızlı` / `En Ekonomik` / `En Güvenli`) | Algoritma, Performans |
| 5 | `phase/5-agent-core` | 3 | 12 | Kural tabanlı karar ajanı + LLM tool-calling gerekçe, istasyon puanlama | Güvenlik, Token |
| 6 | `phase/6-explain-replan` | 3 | 10 | XAI düşünme paneli, haritada eski vs yeni rota, ≤5 sn yeniden planlama | UI/UX |
| 7 | `phase/7-telemetry-analytics` | 4 | 8 | CC-CV şarj & koridor SoC/eğim SVG grafikleri, `1x/2x/5x/Duraklat` kontrolü | UI/UX, Görselleştirme |
| 8 | `phase/8-audit-replay` | 4 | 6 | SQLite olay/karar denetim günlüğü (Audit Log) ve sefer raporu indirme | İzlenebilirlik |
| 9 | `phase/9-hardening-demo` | 4 | 8 | 3 tek-tık rehberli demo, E2E testler, güvenlik/erişilebilirlik cilası | Hepsi |

Branch akışı: `main` ← `develop` ← `phase/0..9-*`.

---

## Faz 0 — Temel (`phase/0-foundation`)
**Görevler:** Pydantic v2 + Zod şemaları (`docs/schema.md`), FastAPI + React/TS/Vite/Tailwind iskeleti, ruff/mypy/ESLint/Prettier, pre-commit (gitleaks), CI.
**Kabul kriterleri**
- [x] `make dev` ile backend + frontend tek komutla açılır
- [x] CI yeşil, repoda sızdırılmış sır yok
- [x] Şema dokümanı gözden geçirildi

## Faz 1 — Simülatör (`phase/1-simulator`)
**Görevler:** Tohumlu (`SimulationRng`) araç hareketi ve batarya tüketimi; 50 istasyon soket doluluk/kuyruk/arıza mantığı; API bağımsız senaryo tetikleyicileri.
**Kabul kriterleri**
- [x] Aynı `seed` → aynı çıktı (demo tekrarlanabilirliği)
- [x] 50 istasyon + 5 araç simülasyonu CPU'da < %10
- [x] Birim test kapsamı ≥ %80 (simülatör)

## Faz 2 — Canlı Dashboard (`phase/2-dashboard`)
**Görevler:** Lazy-load Leaflet haritası ve zoom kümeleme; origin doğrulamalı WebSocket delta akışı (`requestAnimationFrame`); araç durum kartları; `DEMO_MODE` senaryo paneli.
**Kabul kriterleri**
- [x] Harita güncelleme gecikmesi ≤ 1 sn
- [x] Başlangıç JS paketi ≤ 250 KB (gzip)
- [x] Yükleniyor / boş / hata durumları tasarlandı
- [x] Renk körü dostu (renk + ikon + metin), WCAG AA kontrast
- [x] WebSocket origin kontrolü ve mesaj şeması doğrulaması var

## Faz 3 — Fiziksel Menzil, CC-CV Şarj Eğrisi ve Doluluk Modelleri (`phase/3-models`)
**Görevler:** Hız ve eğim faktörlü menzil modeli (v1) + sıcaklık/hava düzeltmesi (v2); **%80 SoC sonrası üstel yavaşlayan (tapering) gerçekçi DC CC-CV şarj eğrisi ve maliyet hesabı**; saat/gün yoğunluğu + kuyruk regresyonlu doluluk tahmini; TTL önbellek ve tahmin API uçları.
**Kabul kriterleri**
- [ ] Tüm model çıktıları `confidence` (`0.0–1.0`) alanı içerir
- [ ] CC-CV şarj modeli `%80–%100` aralığında fiziksel güç düşüşünü (tapering) doğrular
- [ ] Tahmin çağrısı p95 < 50 ms (TTL önbellekli)
- [ ] Girdi sınır kontrolü (negatif hız, `%0–100` dışı batarya, `target_soc <= current_soc` reddedilir)

## Faz 4 — Çok Kriterli Koridor Grafı ve Rotalama Motoru (`phase/4-routing-engine`)
**Görevler:** İstanbul–Ankara koridor segmentleri (mesafe, Bolu Dağı eğim profili, istasyon sapma mesafesi); **`fastest` (En Hızlı), `economical` (En Ekonomik) ve `safe` (En Güvenli Batarya)** modlarında çok kriterli şarj durağı ve hedef çıkış SoC optimizasyonu (`/api/routing/plan`).
**Kabul kriterleri**
- [ ] 3 strateji (`fastest`, `economical`, `safe`) farklı ağırlıklarla tutarlı rota ve şarj planı üretir
- [ ] Seçilen planda hiçbir koridor segmentinde batarya `%5 SoC` altına düşmez (veya erişilemez uyarısı döner)
- [ ] 50 istasyon üzerinde tek rota planlama süresi p95 < 30 ms

## Faz 5 — AI Karar Ajanı ve Çoklu İstasyon Puanlama (`phase/5-agent-core`)
**Görevler:** Kural tabanlı çok kriterli karar ajanı (yol + kuyruk bekleme + CC-CV şarj süresi + maliyet + risk puanı); üzerine olay tabanlı LLM tool-calling gerekçe katmanı (allowlist araçlar, JSON şema doğrulama, otomatik fallback).
**Kabul kriterleri**
- [ ] LLM kapalıyken veya hata verdiğinde sistem kural tabanlı fallback ile kesintisiz çalışır
- [ ] Öneri ≥ 3 alternatif istasyonu puanlayıp karşılaştırır ve adım adım gerekçe üretir
- [ ] Araç izin listesi (allowlist), prompt-injection savunması ve çıktı şema doğrulaması var
- [ ] Tek öneri için LLM bağlamı ≤ 2.000 token

## Faz 6 — Açıklanabilirlik (XAI) ve Canlı Yeniden Planlama UI (`phase/6-explain-replan`)
**Görevler:** Dashboard üzerinde strateji seçici (`En Hızlı` / `En Ekonomik` / `En Güvenli`); kademeli açılan XAI "Düşünme Adımları" ve alternatif karşılaştırma tablosu; Leaflet haritasında eski rota vs yeni rota çizimi; anomali anında otomatik yeniden planlama.
**Kabul kriterleri**
- [ ] Anomali (kritik batarya / hedef istasyon arızası) → yeni öneri ve harita rotası ≤ 5 sn
- [ ] XAI paneli kademeli açılır (özet karar → puan tablosu → düşünme adımları), klavye erişimlidir
- [ ] Haritada eski ve yeni rota görsel + metinsel olarak ayırt edilir

## Faz 7 — Etkileşimli Telemetri Grafikleri ve Simülasyon Kontrolü (`phase/7-telemetry-analytics`)
**Görevler:** Saf erişilebilir SVG ile **CC-CV Şarj Eğrisi (`%SoC vs kW & dk`)** ve **Koridor Batarya SoC / Eğim Profili** grafikleri; canlı simülasyon kontrol çubuğu (`Duraklat/Devam`, `1x / 2x / 5x Hız`, `Tek Adım`, `Seed Sıfırla`).
**Kabul kriterleri**
- [ ] Grafikler harici ağır kütüphane eklemeden başlangıç JS bütçesini (≤ 250 KB gzip) korur
- [ ] Simülasyon hız ve duraklatma kontrolleri WebSocket/API ile senkron çalışır
- [ ] Grafiklerin ekran okuyucu özet metinleri (`aria-label` / tablo özeti) mevcuttur

## Faz 8 — Karar Denetim Günlüğü (Audit Log) ve Sefer Raporu (`phase/8-audit-replay`)
**Görevler:** SQLite tabanlı hafif olay ve ajan karar günlüğü (`backend/app/core/audit.py`); geçmiş anomalileri ve karar gerekçelerini listeleyen denetim çekmecesi; tek tıkla indirilebilir Markdown/JSON sefer analiz raporu.
**Kabul kriterleri**
- [ ] Senaryo tetiklemeleri ve ajan önerileri zaman damgalı olarak kaydedilir ve sorgulanır
- [ ] Loglarda hiçbir sır/anahtar veya ham kullanıcı metni yer almaz
- [ ] Sefer raporu geçerli şemayla dışa aktarılır

## Faz 9 — Sağlamlaştırma, Uçtan Uca Testler ve Rehberli Demo (`phase/9-hardening-demo`)
**Görevler:** 3 tek-tık rehberli demo senaryosu (Normal Koridor, Bolu Tırmanışı Kritik Batarya, Hedef İstasyon Arızası & Anlık Replan); simülasyon → model → rotalama → ajan → denetim → UI uçtan uca testleri; güvenlik ve erişilebilirlik son denetimi.
**Kabul kriterleri**
- [ ] Tüm uçtan uca senaryo testleri yeşil ve demo %100 internetsiz çalışır
- [ ] `pip-audit` ve `npm audit` yüksek/kritik zafiyet = 0
- [ ] Başlangıç JS ≤ 250 KB gzip, WCAG AA erişilebilirlik kontrolleri tam
- [ ] `v1.0.0` etiketi atıldı ve `main` branch'i güncellendi

---

## Her Fazın "Bitti" Tanımı (Definition of Done)
1. Kabul kriterleri `ROADMAP.md` üzerinde işaretlendi
2. `make lint test audit` (ruff, mypy, eslint, prettier, pytest, vitest, build, audit) yeşil
3. `docs/CONTEXT.md` güncellendi (≤ 15 satır)
4. Faz kendi branch'ine (`phase/N-...`) commit & push edildi, ardından `develop`'a birleştirilip `v0.(N+1).0` / `v1.0.0` etiketi aldı
