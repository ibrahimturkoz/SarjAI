# ŞarjAI — Final Proje Raporu (`v1.0.0`)
**Akıllı Menzil, CC-CV Şarj Fiziği ve Çok Kriterli Rotalama Asistanı · 10 Fazlı Mühendislik Teslimi**
Tarih: Aralık 2026 · Süre: 4 Hafta (~86 saat, 10 Faz / 10 Git Branch) · Sürüm: **`v1.0.0` (Tamamlandı)**

---

## 1. Yönetici Özeti
ŞarjAI, elektrikli araç sürücülerine **"Mevcut batarya, yol eğimi ve hava koşuluyla hedefe güvenle varabilir miyim? Hangi istasyonda yüzde kaça kadar şarj etmeliyim ve neden?"** sorularının yanıtını fiziksel modellere dayalı, çok kriterli (`En Hızlı`, `En Ekonomik`, `En Güvenli`) ve **açıklanabilir (XAI)** biçimde sunan yapay zeka destekli karar asistanıdır. Sistem tohumlu (`seed=42`) simülasyon verisi ve deterministik kural yedekliliğiyle **%100 çevrimdışı** çalışır.

## 2. Problem ve Mühendislik Çözümü
| # | Geleneksel Eksik | ŞarjAI Mühendislik Yaklaşımı |
|---|---|---|
| 1 | Sabit WLTP menzil varsayımı | Hız (aerodinamik sürüklenme), Bolu Dağı eğim profili ve sıcaklık/hava faktörlü dinamik menzil (v1/v2) |
| 2 | Doğrusal şarj süresi hatası | **Gerçekçi DC CC-CV şarj eğrisi** (`%80 SoC` sonrası üstel güç düşüşü / tapering analizi) |
| 3 | Statik doluluk bilgisi | Saat/gün yoğunluğu + kuyruk eğilimi regresyonu ile varış anı bekleme tahmini |
| 4 | Tek boyutlu rota önerisi | 3 strateji: **En Hızlı** (yol+bekleme+şarj), **En Ekonomik** (TL/kWh), **En Güvenli** (`%5 SoC` tamponu) |
| 5 | Kara kutu AI önerisi | Kural tabanlı deterministik puanlama + allowlist LLM gerekçe + XAI düşünme zinciri + SQLite denetim izi |

## 3. Sistem Mimarisi (6 Katman)
1. **Simülasyon Katmanı (`backend/app/simulator/`):** Seed'li 50 istasyon + 5 araç İstanbul–Ankara koridor fiziği ve senaryo motoru.
2. **Fiziksel ve İstatistiksel Modeller (`backend/app/models/`):** Menzil v1/v2, CC-CV DC şarj eğrisi, doluluk regresyonu, TTL önbellek.
3. **Rotalama Motoru (`backend/app/routing/`):** Koridor segment grafı ve DP tabanlı çok kriterli şarj/çıkış-SoC optimizasyonu.
4. **Karar Ajanı (`backend/app/agent/`):** Kural tabanlı çoklu istasyon puanlayıcı + allowlist korumalı LLM gerekçe ve canlı yeniden planlama (`replan`) motoru.
5. **Denetim, Demo ve API Katmanı (`backend/app/api/`, `backend/app/core/`):** WebSocket delta akışı, bellek sınırlı rate-limit, CSP/Permissions-Policy başlıkları, değiştirilemez SQLite karar günlüğü ve 3 tek-tık rehberli demo orkestratörü (`/api/demo/*`).
6. **Sunum ve Telemetri (`frontend/src/`):** React 18 + TypeScript (`strict`) + Tailwind + lazy Leaflet kümeleme + saf SVG CC-CV şarj/rakım grafikleri + tek-tık rehberli demo ve denetim replay panelleri.

## 4. 10 Faz / 10 Branch Final Teslim Tablosu
| Faz | Branch | Hafta | Saat | Ana Çıktı | Tag | Durum |
|---|---|---|---|---|---|---|
| 0 | `phase/0-foundation` | H1 | 4 | Şemalar, monorepo, güvenlik başlıkları, CI | `v0.1.0` | Tamamlandı |
| 1 | `phase/1-simulator` | H1 | 6 | Seed'li koridor simülatörü ve senaryo motoru | `v0.2.0` | Tamamlandı |
| 2 | `phase/2-dashboard` | H1 | 12 | Kümelemeli Leaflet, WS delta, DEMO paneli | `v0.3.0` | Tamamlandı |
| 3 | `phase/3-models` | H2 | 10 | Menzil v1/v2, CC-CV şarj eğrisi, doluluk tahmini | `v0.4.0` | Tamamlandı |
| 4 | `phase/4-routing-engine` | H2 | 10 | En Hızlı / En Ekonomik / En Güvenli DP rotalama | `v0.5.0` | Tamamlandı |
| 5 | `phase/5-agent-core` | H3 | 12 | Kural + LLM karar ajanı, ≥3 alternatif puanlama | `v0.6.0` | Tamamlandı |
| 6 | `phase/6-explain-replan` | H3 | 10 | XAI düşünme paneli, eski/yeni rota, ≤5s replan | `v0.7.0` | Tamamlandı |
| 7 | `phase/7-telemetry-analytics` | H4 | 8 | Saf SVG şarj & SoC-eğim grafikleri, hız kontrolü | `v0.8.0` | Tamamlandı |
| 8 | `phase/8-audit-replay` | H4 | 6 | SQLite append-only karar denetim günlüğü ve sefer raporu | `v0.9.0` | Tamamlandı |
| 9 | `phase/9-hardening-demo` | H4 | 8 | 3 tek-tık rehberli demo, güvenlik/yük testleri ve final teslim | `v1.0.0` | Tamamlandı |

## 5. Faz 9 Sertleştirme, Graceful Degradation ve Rehberli Demo Çıktıları
- **3 Tek-Tık Rehberli Demo (`/api/demo/presets`, `/api/demo/run`, `GuidedDemoPanel`, `backend/scripts/run_guided_demo.py`):**
  1. *Normal Koridor Seyri (`normal_cruise`):* `Seed 42` başlangıçta `En Hızlı` strateji, ≥3 aday karşılaştırması ve CC-CV telemetri profili.
  2. *Bolu Dağı Kritik Batarya (`bolu_critical_battery`):* Bataryanın `%14 SoC` düzeyine düşmesi ve `snow` koşulunda `En Güvenli` (`%5 SoC` tamponlu) rotaya otomatik geçiş.
  3. *Hedef İstasyon Arızası & Anlık Replan (`target_station_fault_replan`):* Önerilen istasyonun arızalanması üzerine arızalı durağın dışlanıp eski/yeni rota farkıyla milisaniyeler içinde yeniden planlanması.
- **Güvenlik Sertleştirmesi & Yedeklilik (Graceful Degradation):** Sıkı CSP (`object-src 'none'`, `frame-ancestors 'none'`), `Permissions-Policy`, bellek sınırlı (`OrderedDict`) kayan pencere hız sınırlayıcı, WebSocket eşzamanlı bağlantı tavanı, regex tabanlı path/query doğrulama ve LLM veya SQLite erişilemediğinde dahi kesintisiz kural tabanlı fallback.

## 6. Doğrulanan Başarı Bütçeleri ve Kalite Kapıları
- **Performans:** Anomali → yeni rota/öneri ≤ 5 sn (ölçülen < 50 ms) · WS → ekran ≤ 1 sn · Model p95 < 50 ms · Rota planlama p95 < 30 ms · Başlangıç JS ≤ 250 KB gzip.
- **Güvenlik:** CORS/WS origin allowlist (`*` yasak), CSP ve tarayıcı koruma başlıkları, IP bazlı rate-limit, prompt-injection allowlist + şema doğrulama, SHA-256 bütünlüklü ve sır maskelemeli denetim kaydı, `pip-audit` & `npm audit` sıfır yüksek/kritik zafiyet.
- **UI/UX ve Erişilebilirlik:** 4 durum tasarımı (`loading/empty/error/ready`), renk + ikon + Türkçe metin, WCAG 2.2 AA kontrast, `Ana içeriğe atla` bağlantısı, klavye erişimi, açık/koyu tema ve `prefers-reduced-motion` desteği.
