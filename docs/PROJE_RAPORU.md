# ŞarjAI — Proje Raporu
**Akıllı Menzil, CC-CV Şarj Fiziği ve Çok Kriterli Rotalama Asistanı · 10 Fazlı Mühendislik Planı**
Tarih: Aralık 2026 · Süre: 4 Hafta (~86 saat, 10 Faz / 10 Git Branch)

---

## 1. Yönetici Özeti
ŞarjAI, elektrikli araç sürücülerine **"Mevcut batarya, yol eğimi ve hava koşuluyla hedefe güvenle varabilir miyim? Hangi istasyonda yüzde kaça kadar şarj etmeliyim ve neden?"** sorularının yanıtını fiziksel modellere dayalı, çok kriterli (`En Hızlı`, `En Ekonomik`, `En Güvenli`) ve **açıklanabilir (XAI)** biçimde sunan yapay zeka destekli karar asistanıdır. Sistem tohumlu (seeded) simülasyon verisiyle %100 çevrimdışı çalışabilir.

## 2. Problem ve Mühendislik Çözümü
| # | Geleneksel Eksik | ŞarjAI Mühendislik Yaklaşımı |
|---|---|---|
| 1 | Sabit WLTP menzil varsayımı | Hız (aerodinamik sürüklenme), Bolu Dağı eğim profili ve sıcaklık faktörlü dinamik menzil |
| 2 | Doğrusal şarj süresi hatası | **Gerçekçi DC CC-CV şarj eğrisi** (%80 SoC sonrası üstel güç düşüşü / tapering analizi) |
| 3 | Statik doluluk bilgisi | Saat/gün yoğunluğu + kuyruk eğilimi regresyonu ile varış anı bekleme tahmini |
| 4 | Tek boyutlu rota önerisi | 3 strateji: **En Hızlı** (yol+bekleme+şarj), **En Ekonomik** (TL/kWh), **En Güvenli** (SoC tamponu) |
| 5 | Kara kutu AI önerisi | Kural tabanlı deterministik puanlama + LLM gerekçe + XAI düşünme zinciri + SQLite denetim izi |

## 3. Sistem Mimarisi (6 Katman)
1. **Simülasyon Katmanı (`backend/app/simulator/`):** Seed'li 50 istasyon + 5 araç İstanbul–Ankara koridor fiziği.
2. **Fiziksel ve İstatistiksel Modeller (`backend/app/models/`):** Menzil v1/v2, CC-CV DC şarj eğrisi, doluluk regresyonu, TTL önbellek.
3. **Rotalama Motoru (`backend/app/routing/`):** Koridor segment grafı ve çok kriterli şarj/çıkış-SoC optimizasyonu.
4. **Karar Ajanı (`backend/app/agent/`):** Kural tabanlı çoklu istasyon puanlayıcı + allowlist korumalı LLM gerekçe katmanı.
5. **Denetim ve API Katmanı (`backend/app/api/`, `backend/app/core/`):** WebSocket delta akışı, rate-limit, güvenlik başlıkları, SQLite karar günlüğü.
6. **Sunum ve Telemetri (`frontend/src/`):** React 18 + TypeScript (`strict`) + Tailwind + lazy Leaflet kümeleme + SVG şarj/eğim grafikleri.

## 4. 10 Faz / 10 Branch Geliştirme Planı
| Faz | Branch | Hafta | Saat | Ana Çıktı | Tag |
|---|---|---|---|---|---|
| 0 | `phase/0-foundation` | H1 | 4 | Şemalar, monorepo, güvenlik başlıkları, CI | `v0.1.0` |
| 1 | `phase/1-simulator` | H1 | 6 | Seed'li koridor simülatörü ve senaryo motoru | `v0.2.0` |
| 2 | `phase/2-dashboard` | H1 | 12 | Kümelemeli Leaflet, WS delta, DEMO paneli | `v0.3.0` |
| 3 | `phase/3-models` | H2 | 10 | Menzil v1/v2, CC-CV şarj eğrisi, doluluk tahmini | `v0.4.0` |
| 4 | `phase/4-routing-engine` | H2 | 10 | En Hızlı / En Ekonomik / En Güvenli rotalama | `v0.5.0` |
| 5 | `phase/5-agent-core` | H3 | 12 | Kural + LLM karar ajanı, ≥3 alternatif puanlama | `v0.6.0` |
| 6 | `phase/6-explain-replan` | H3 | 10 | XAI düşünme paneli, eski/yeni rota, ≤5s replan | `v0.7.0` |
| 7 | `phase/7-telemetry-analytics` | H4 | 8 | SVG şarj & SoC-eğim grafikleri, hız kontrolü | `v0.8.0` |
| 8 | `phase/8-audit-replay` | H4 | 6 | SQLite karar denetim günlüğü ve sefer raporu | `v0.9.0` |
| 9 | `phase/9-hardening-demo` | H4 | 8 | 3 tek-tık rehberli demo, E2E testler ve teslim | `v1.0.0` |

## 5. Başarı Bütçeleri ve Kalite Kapıları
- **Performans:** Anomali → yeni rota/öneri ≤ 5 sn · WS → ekran ≤ 1 sn · Model p95 < 50 ms · Rota planlama p95 < 30 ms · Başlangıç JS ≤ 250 KB gzip.
- **Güvenlik:** CORS/WS origin allowlist (`*` yasak), CSP ve tarayıcı koruma başlıkları, IP bazlı rate-limit, prompt-injection allowlist + şema doğrulama, `pip-audit` & `npm audit` sıfır yüksek zafiyet.
- **UI/UX ve Erişilebilirlik:** 4 durum tasarımı, renk + ikon + Türkçe metin, WCAG 2.2 AA kontrast, klavye erişimi, açık/koyu tema, azaltılmış hareket desteği.
