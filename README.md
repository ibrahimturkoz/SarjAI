<div align="center">

# ⚡ ŞarjAI

**Elektrikli Araçlar İçin Fiziksel Modelli Şarj Rotalama, Açıklanabilir AI (XAI) Karar Ajanı, Gerçek Zamanlı Telemetri ve Denetlenebilir Karar Geçmişi Platformu**

[![Release](https://img.shields.io/badge/release-v1.0.0-0f766e?style=flat-square)](https://github.com/ibrahimturkoz/SarjAI/releases/tag/v1.0.0)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.10%20%7C%20CI%203.12-3776AB?style=flat-square&logo=python&logoColor=white)](pyproject.toml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.162.5-009688?style=flat-square&logo=fastapi&logoColor=white)](backend/requirements.txt)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=flat-square&logo=react&logoColor=black)](frontend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7.3%20(strict)-3178C6?style=flat-square&logo=typescript&logoColor=white)](frontend/tsconfig.json)
[![CI](https://github.com/ibrahimturkoz/SarjAI/actions/workflows/ci.yml/badge.svg)](https://github.com/ibrahimturkoz/SarjAI/actions/workflows/ci.yml)

</div>

---

## 🎯 Değer Önerisi

**ŞarjAI**, elektrikli araç sürücülerine hız, eğim, hava koşulu ve **CC-CV DC hızlı şarj fiziğine (`%80 SoC` tapering)** dayalı çok kriterli şarj rotalaması; kural tabanlı deterministik puanlama üzerine inşa edilmiş **açıklanabilir yapay zeka (XAI)** karar ajanı; gerçek zamanlı **WebSocket delta telemetrisi** ve **SHA-256 bütünlük doğrulamalı, değiştirilemez (append-only) SQLite karar geçmişi** sunan uçtan uca bir mühendislik platformudur.

---

## ✨ Öne Çıkan Özellikler

Proje, birbirini izleyen 10 mühendislik fazı (`phase/0-foundation` → `phase/9-hardening-demo`) boyunca katmanlı olarak geliştirilmiştir:

- **Çift Taraflı Veri Sözleşmesi ve Güvenlik Temeli (`Faz 0`):** Backend'de Pydantic v2 (`extra="forbid"`) ve Frontend'de Zod v4 ile sıkı tip/sınır doğrulaması; CSP (`object-src 'none'`, `frame-ancestors 'none'`), `Permissions-Policy`, `X-Frame-Options: DENY` ve CORS/WebSocket origin allowlist (`*` yasak) korumaları.
- **Deterministik Koridor Simülatörü (`Faz 1`):** Tohumlu (`seed=42`) rastgele sayı üreteci (`SimulationRng`) üzerinde İstanbul–Ankara otoyol koridorunda 50 şarj istasyonu (soket tipi, doluluk, kuyruk, arıza) ve 5 elektrikli aracın tekrarlanabilir hareket/batarya simülasyonu.
- **Canlı Harita ve WebSocket Delta Akışı (`Faz 2`):** Ayrı chunk olarak `lazy-load` yüklenen, zoom kümelemeli Leaflet haritası; tam durum yerine yalnızca değişen alanları taşıyan WebSocket delta protokolü ve `requestAnimationFrame` tabanlı akıcı arayüz güncellemeleri.
- **Fiziksel Menzil, CC-CV Şarj Eğrisi ve Doluluk Modelleri (`Faz 3`):** Aerodinamik hız ve Bolu Dağı eğim/rejenerasyon etkili Menzil v1 + ortam sıcaklığı/yağış düzeltmeli Menzil v2; `%0–20` ön-koşullama, `%20–80` sabit tepe güç ve `%80–100` üstel güç düşüşünü (tapering) hesaplayan **DC CC-CV şarj eğrisi**; saat/gün profili ve anlık kuyruk regresyonlu doluluk tahmini (`confidence: 0.0–1.0` ve TTL önbellekli).
- **Çok Kriterli Dinamik Programlama (DP) Rotalama Motoru (`Faz 4`):** İstanbul–Ankara koridor grafında istasyon sapma mesafeleri ve eğim profilini dikkate alarak `fastest` (En Hızlı), `economical` (En Ekonomik — TL/kWh) ve `safe` (En Güvenli — `%5 SoC` emniyet tabanı garantili) stratejilerinde optimal durak ve çıkış SoC planlaması.
- **Allowlist Korumalı XAI Karar Ajanı (`Faz 5`):** Önce yol, bekleme, CC-CV şarj süresi, maliyet ve güvenlik riskini değerlendiren deterministik çok kriterli puanlama matrisi (en az 3 alternatif istasyon karşılaştırması); üzerine yalnızca olay anında devreye giren, allowlist araç kısıtlı, prompt-injection savunmalı, `≤ 2.000` token bağlam bütçeli ve JSON şema doğrulamalı LLM gerekçe katmanı (LLM kapalı veya erişilemez olduğunda `%100` kesintisiz kural tabanlı fallback).
- **Kademeli XAI Paneli ve Canlı Yeniden Planlama (`Faz 6`):** Strateji seçici, 3 kademeli XAI düşünme paneli (*Özet Karar → Alternatif Puan Tablosu → Düşünme Zinciri Adımları*), harita üzerinde eski rota (kesikli) ile yeni rotanın (düz çizgi) karşılaştırmalı gösterimi ve anomali anında `≤ 5 sn` hedef bütçeyle otomatik `replan`.
- **Sıfır Bağımlılıklı Saf SVG Telemetri ve Akış Kontrolü (`Faz 7`):** Harici grafik kütüphanesi eklemeden erişilebilir saf SVG ile çizilen **CC-CV Şarj Güç/Süre Eğrisi (`%80` tapering diz noktası işaretli)** ve **Koridor Batarya SoC / Rakım Profili**; `Duraklat/Devam`, `1x / 2x / 5x Hız`, `Tek Adım` ve `Seed Sıfırla` simülasyon kontrol çubuğu.
- **Değiştirilemez SQLite Karar Denetim Günlüğü ve Sefer Raporu (`Faz 8`):** Python `sqlite3` üzerinde `BEFORE UPDATE` ve `BEFORE DELETE` tetikleyicileriyle korunan append-only denetim tablosu, hassas veri/token maskeleme (`scrub_audit_text`), kanonik JSON üzerinden **SHA-256 bütünlük özeti** (`integrity_sha256`), arayüzde adım adım karar inceleme (replay) ve tek tıkla `.md` / `.json` sefer analiz raporu dışa aktarma.
- **Rehberli Tek-Tık Demo ve Üretim Sertleştirmesi (`Faz 9`):** `%100` çevrimdışı çalışan 3 tek-tık demo senaryosu (`normal_cruise`, `bolu_critical_battery`, `target_station_fault_replan`), bellek sınırlı (`OrderedDict`) kayan pencere hız sınırlayıcı (rate limiter), WebSocket eşzamanlı istemci tavanı ve SQLite/LLM arızalarında dahi kesintisiz hizmet veren *graceful degradation* mimarisi.

---

## 🏗️ Mimari Genel Bakış

ŞarjAI, tek yönlü katman bağımlılıklarına sahip **6 katmanlı** bir monorepo mimarisiyle tasarlanmıştır:

1. **Simülasyon Katmanı (`backend/app/simulator/`):** Seed'li koridor fiziği, 50 istasyon / 5 araç durum makinesi ve anomali senaryo motoru.
2. **Fiziksel ve İstatistiksel Modeller (`backend/app/models/`):** Menzil v1/v2, CC-CV DC şarj eğrisi, doluluk regresyonu ve TTL önbellek (`TtlCache`).
3. **Rotalama Motoru (`backend/app/routing/`):** Koridor segment grafı, DP çözücü ve 3 stratejili şarj/çıkış-SoC planlayıcı.
4. **Karar Ajanı (`backend/app/agent/`):** Kural tabanlı çoklu istasyon puanlayıcı, düşünme adımı üreticisi, canlı yeniden planlama (`replan`) ve allowlist LLM adaptörü.
5. **API, Güvenlik ve Denetim Katmanı (`backend/app/api/`, `backend/app/core/`):** FastAPI REST uçları, origin doğrulamalı WebSocket delta yayını (`LiveSimulationHub`), kayan pencere rate-limit, güvenlik başlıkları ve append-only SQLite denetim deposu (`AuditLogStore`).
6. **Sunum ve Telemetri Katmanı (`frontend/src/`):** React 18 + TypeScript (`strict`), Zod çalışma zamanı şema doğrulaması, `lazy` Leaflet harita kümeleme, saf SVG telemetri grafikleri, XAI düşünme paneli ve denetim replay arayüzü.

```mermaid
flowchart TB
    subgraph FE["Frontend — React 18 + TypeScript (strict) + Vite + Tailwind + Zod"]
        UI_DEMO["Rehberli Demo & Senaryo Paneli"]
        UI_MAP["Lazy Leaflet Harita & Kümeleme<br/>(Eski vs Yeni Rota)"]
        UI_XAI["Strateji Seçici & 3 Kademeli XAI Paneli"]
        UI_SVG["Saf SVG Telemetri Grafikleri<br/>(CC-CV %80 Tapering & Koridor SoC/Rakım)"]
        UI_AUDIT["Denetim Zaman Çizelgesi & Sefer Raporu (.md/.json)"]
    end

    subgraph API["Backend API & Güvenlik Katmanı — FastAPI + Pydantic v2"]
        SEC["SecurityHeadersMiddleware (CSP) · CORS/WS Allowlist · Rate Limiter"]
        REST["REST Endpoints<br/>(/api/models, /api/routing, /api/agent, /api/telemetry, /api/audit, /api/demo)"]
        WS["WebSocket Hub (/ws/live)<br/>Snapshot + Hız Senkronlu Delta Akışı"]
    end

    subgraph CORE["Çekirdek Mühendislik & Karar Katmanları"]
        SIM["Deterministik Simülatör (Seed=42)<br/>50 İstasyon · 5 Araç · Anomali Senaryoları"]
        MOD["Fiziksel & İstatistiksel Modeller (TTL Cache)<br/>Menzil v1/v2 · CC-CV Şarj Eğrisi · Doluluk Regresyonu"]
        ROT["Çok Kriterli Koridor DP Rotalama<br/>fastest · economical · safe (%5 SoC tabanı)"]
        AGT["Karar Ajanı & Replan Motoru<br/>Deterministik Puanlama + Olay Tabanlı Allowlist LLM (≤2000 tok)"]
    end

    subgraph DATA["Kalıcılık & İzlenebilirlik"]
        SQLITE[("SQLite Append-Only Audit Log<br/>Sır Maskeleme + SHA-256 Bütünlük Özeti")]
    end

    UI_DEMO & UI_XAI & UI_SVG & UI_AUDIT <-->|"HTTP JSON (Pydantic ↔ Zod)"| SEC
    UI_MAP <-->|"WS Snapshot / Delta"| WS
    SEC --> REST
    WS <--> SIM
    REST --> SIM & MOD & ROT & AGT
    SIM --> MOD --> ROT --> AGT
    REST & AGT -->|"Zaman Damgalı & Değiştirilemez Kayıt"| SQLITE
```

---

## 🛠️ Teknoloji Yığını

Tüm paket sürümleri doğrudan [`backend/requirements.txt`](backend/requirements.txt), [`pyproject.toml`](pyproject.toml) ve [`frontend/package.json`](frontend/package.json) dosyalarından alınmıştır.

### Backend (`Python >=3.10`, CI: `Python 3.12`)

| Bileşen | Paket / Araç | Sürüm | Rolü |
|---|---|---|---|
| Web Çatısı | `fastapi` | `0.162.5` | Asenkron REST API, WebSocket ve OpenAPI şema üretimi |
| ASGI Sunucusu | `uvicorn[standard]` | `0.54.0` | Yüksek başarım ASGI uygulama sunucusu |
| Veri Doğrulama | `pydantic` | `2.14.4` | Sıkı tip, sınır ve JSON şema doğrulaması (`extra="forbid"`) |
| Konfigürasyon | `pydantic-settings` | `2.15.0` | `.env` tabanlı tip güvenli ortam değişkeni yönetimi |
| HTTP İstemcisi | `httpx` | `0.29.0` | Zaman aşımlı (`3.5 sn`) asenkron OpenAI-uyumlu LLM çağrıları ve test istemcisi |
| Denetim Deposu | `sqlite3` (stdlib) | Python stdlib | Harici ORM gerektirmeyen, trigger korumalı append-only karar günlüğü |
| Kalite & Güvenlik | `ruff`, `mypy`, `pytest`, `pip-audit` | CI & yerel | Linting, `strict` statik tip kontrolü, birim/E2E testler ve zafiyet taraması |

### Frontend (`Node.js 24` CI)

| Bileşen | Paket / Araç | Sürüm | Rolü |
|---|---|---|---|
| UI Kütüphanesi | `react` / `react-dom` | `^18.3.1` | Bileşen tabanlı kullanıcı arayüzü |
| Tip Sistemi | `typescript` | `^5.7.3` | `strict: true`, `noImplicitAny: true` tip güvenliği |
| Derleyici | `vite` / `@vitejs/plugin-react` | `^8.4.2` / `^6.3.1` | Hızlı geliştirme sunucusu ve chunk-ayrımlı üretim derlemesi |
| Şema Doğrulama | `zod` | `^4.6.7` | REST ve WebSocket mesajlarının çalışma zamanı doğrulaması |
| Harita Motoru | `leaflet` | `^1.9.4` | `React.lazy` ile yüklenen kümelemeli koridor ve rota haritası |
| Stil & İkonlar | `tailwindcss` / `lucide-react` | `^3.4.17` / `^0.475.0` | Tasarım token'ları, açık/koyu tema ve erişilebilir durum ikonları |
| Test & Linting | `vitest` / `@testing-library/react` / `eslint` / `prettier` | `^5.1.2` / `^16.2.0` / `^9.21.0` / `^3.5.2` | JSDOM bileşen testleri, kod kalitesi ve biçimlendirme |

---

## 📂 Proje Yapısı

```text
SarjAI/
├── .agent/workflows/          # Faz başlatma ve bitirme otomasyon iş akışları
├── .agents/rules/             # Çekirdek, güvenlik ve UI/performans mühendislik kuralları
├── .github/workflows/ci.yml   # GitHub Actions CI hattı (backend, frontend, gitleaks)
├── backend/
│   ├── app/
│   │   ├── agent/             # Puanlama matrisi, düşünme zinciri, replan ve allowlist LLM adaptörü
│   │   ├── api/               # REST router'ları, WebSocket delta hub'ı ve rehberli demo koşucusu
│   │   ├── core/              # Settings, CSP güvenlik başlıkları, rate-limiter, SQLite audit & rapor
│   │   ├── models/            # Menzil (v1/v2), CC-CV şarj eğrisi, doluluk regresyonu ve TTL önbellek
│   │   ├── routing/           # İstanbul–Ankara koridor grafı, DP çözücü ve rota izi üreticisi
│   │   ├── schemas/           # Pydantic v2 veri modelleri (vehicle, station, routing, agent, audit, demo)
│   │   ├── simulator/         # Seed'li koridor simülasyon motoru, fizik, istasyon ağı ve senaryolar
│   │   └── main.py            # FastAPI uygulama fabrikası (create_app)
│   ├── scripts/
│   │   └── run_guided_demo.py # %100 çevrimdışı 3 tek-tık rehberli demo doğrulama betiği
│   ├── tests/                 # 11 test modülü (birim, güvenlik, yedeklilik, p95 bütçe ve E2E testler)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/        # Harita, SVG şarj/rakım grafikleri, XAI kartları, simülasyon kontrolü
│   │   ├── features/          # GuidedDemoPanel, XaiExplainPanel, TelemetryAnalyticsPanel, AuditTimelinePanel
│   │   ├── lib/               # Zod şemaları, API/WS istemcileri, kümeleme ve SVG matematik yardımcıları
│   │   ├── styles/tokens.css  # Açık/koyu tema tasarım token'ları
│   │   └── __tests__/         # 7 Vitest + Testing Library test dosyası
│   ├── package.json
│   └── vite.config.ts
├── docs/
│   ├── phases/                # phase-0.md … phase-9.md faz kapsam paketleri
│   ├── ANTIGRAVITY_KULLANIM.md
│   ├── BRANCH_STRATEJISI.md
│   ├── CONTEXT.md             # Canlı proje hafızası
│   ├── DEMO_KILAVUZU.md       # 3 tek-tık rehberli demo sunum kılavuzu
│   ├── PROJE_RAPORU.md        # v1.0.0 final mühendislik raporu
│   └── schema.md              # Backend ↔ Frontend ortak veri sözleşmesi
├── Makefile                   # Linux/macOS tek-komut görev çalıştırıcısı (dev, lint, test, audit)
├── make.cmd                   # Windows tek-komut görev çalıştırıcısı
├── ROADMAP.md                 # 10 fazlı mühendislik yol haritası ve kabul kriterleri
├── RULES.md                   # Zorunlu güvenlik, performans bütçesi ve UX kuralları
└── pyproject.toml             # Ruff, Mypy (strict) ve Pytest yapılandırması
```

---

## 🗺️ Geliştirme Yol Haritası ve Tamamlanan Fazlar

Proje **10 Faz / 10 İzole Git Branch** disipliniyle geliştirilmiş; her faz kalite kapılarından geçtikten sonra `--no-ff` merge ile `develop` dalına entegre edilerek semantik sürüm etiketi (`v0.1.0` → `v1.0.0`) almıştır.

| Faz | Faz Adı | Git Branch | Sürüm | Temel Mühendislik Çıktısı | Durum |
|---:|---|---|---|---|---|
| **0** | Temel ve Şemalar | `phase/0-foundation` | `v0.1.0` | Pydantic v2 & Zod şemaları, monorepo iskeleti, güvenlik başlıkları, pre-commit ve CI hattı | ✅ Tamamlandı |
| **1** | Koridor Simülatörü | `phase/1-simulator` | `v0.2.0` | `SimulationRng` tohumlu 50 istasyon + 5 araç hareket/batarya fiziği ve senaryo tetikleyicileri | ✅ Tamamlandı |
| **2** | Canlı Dashboard | `phase/2-dashboard` | `v0.3.0` | Lazy-load kümelemeli Leaflet harita, origin korumalı WebSocket delta akışı ve DEMO paneli | ✅ Tamamlandı |
| **3** | Fiziksel Modeller | `phase/3-models` | `v0.4.0` | Dinamik menzil (v1/v2), `%80` sonrası üstel tapering'li **CC-CV DC şarj eğrisi**, doluluk tahmini ve TTL önbellek | ✅ Tamamlandı |
| **4** | Rotalama Motoru | `phase/4-routing-engine` | `v0.5.0` | İstanbul–Ankara koridor grafı ve `fastest` / `economical` / `safe` çok kriterli DP şarj rotalama motoru | ✅ Tamamlandı |
| **5** | AI Karar Ajanı | `phase/5-agent-core` | `v0.6.0` | Çok kriterli istasyon puanlama matrisi (`≥ 3` aday) ve allowlist korumalı, şema doğrulamalı LLM gerekçe ajanı | ✅ Tamamlandı |
| **6** | XAI & Canlı Replan | `phase/6-explain-replan` | `v0.7.0` | Strateji seçici, 3 kademeli XAI düşünme paneli, haritada eski/yeni rota çizimi ve otomatik yeniden planlama | ✅ Tamamlandı |
| **7** | Telemetri & Kontrol | `phase/7-telemetry-analytics` | `v0.8.0` | Saf SVG CC-CV şarj ve koridor SoC/rakım grafikleri; `Duraklat`, `1x/2x/5x`, `Tek Adım`, `Seed Sıfırla` kontrolü | ✅ Tamamlandı |
| **8** | Denetim & Replay | `phase/8-audit-replay` | `v0.9.0` | Append-only SQLite karar denetim günlüğü (SHA-256 özeti), adım adım inceleme ve `.md`/`.json` sefer raporu | ✅ Tamamlandı |
| **9** | Sertleştirme & Demo | `phase/9-hardening-demo` | `v1.0.0` | 3 tek-tık rehberli çevrimdışı demo, yedeklilik (*graceful degradation*), yük/p95 bütçe testleri ve final teslim | ✅ Tamamlandı |

---

## 🛡️ Kalite Kapıları, Performans Bütçeleri ve Güvenilirlik

Her PR ve `develop` / `main` push işlemi [`.github/workflows/ci.yml`](.github/workflows/ci.yml) üzerindeki 3 paralel GitHub Actions işiyle otomatik olarak denetlenir:

1. **Backend Kalite Hattı (`Python 3.12`):**
   - `ruff check backend` (`E, F, I, UP, B, SIM, S, ANN, N` kural setleri — güvenlik ve zorunlu tip anotasyonu kontrolleri dahil)
   - `mypy backend/app` (`strict = true` ve `pydantic.mypy` eklentisiyle tam statik tip doğrulaması, **59 kaynak dosyada 0 hata**)
   - `pytest backend --maxfail=1` (**11 test modülü, 51 test senaryosu**: şema sınırları, deterministik simülasyon, CC-CV fiziği, DP rotalama, prompt-injection & fallback, XAI replan, telemetri, SQLite immutability, eşzamanlı HTTP/WebSocket yük ve yedeklilik testleri)
   - `pip-audit -r backend/requirements.txt` (**0 bilinen güvenlik zafiyeti**)
2. **Frontend Kalite Hattı (`Node.js 20`):**
   - `npm run lint` (`ESLint 9` + `typescript-eslint` + `Prettier` biçim kontrolü, `any` kullanımı yasak)
   - `npm test -- --run` (`Vitest` + `Testing Library` ile **7 test dosyasında 26 bileşen ve şema testi**)
   - `npm run build` (`tsc -b && vite build` üretim derlemesi)
   - `npm audit --audit-level=high` (yüksek/kritik bağımlılık zafiyet denetimi)
3. **Sır Taraması (`secrets`):**
   - `gitleaks v8.30.1` ve `.pre-commit-config.yaml` ile tüm Git geçmişinde API anahtarı ve sır sızıntısı taraması.

### Doğrulanan Performans Bütçeleri (`RULES.md §2` & `test_hardening.py`)

| Metrik | Tasarım Hedefi | Doğrulanan Gerçek Değer | Kaynak |
|---|---|---|---|
| Anomali → Yeni Rota & Öneri | `≤ 5.0 sn` | **`40.3 ms – 62.9 ms`** (3 rehberli demo uçtan uca) | `run_guided_demo.py`, `docs/CONTEXT.md` |
| Model Tahmini (`p95`, TTL önbellekli) | `< 50 ms` | Otomatik testle doğrulandı (`assert model_p95 < 50.0`) | `backend/tests/test_hardening.py` |
| Koridor Rota Planlama (`p95`, 50 istasyon) | `< 30 ms` | Otomatik testle doğrulandı (`assert route_p95 < 30.0`) | `backend/tests/test_hardening.py` |
| HTTP API Yanıt Süresi (`p95`) | `≤ 200 ms` | Otomatik testle doğrulandı (`assert api_p95 <= 200.0`) | `backend/tests/test_hardening.py` |
| LLM Bağlam Bütçesi | `≤ 2.000 token` | Sert üst sınır (`MAX_CONTEXT_TOKENS = 2000`, `max_tokens ≤ 600`) | `backend/app/agent/llm_adapter.py` |
| Başlangıç JS Paketi (`gzip`) | `≤ 250 KB` | **`99.24 KB gzip`** (`index.js`) + **`45.52 KB gzip`** (`LiveMap.js` lazy chunk) | `vite build` üretim çıktısı |

---

## 🚀 Kurulum ve Çalıştırma (Quickstart)

ŞarjAI harici bir veritabanı sunucusu veya zorunlu API anahtarı gerektirmez; varsayılan ayarlarla **%100 çevrimdışı** çalışır.

### Ön Koşullar
- **Python** `>= 3.10` (`3.12` önerilir)
- **Node.js** `>= 22.22.2` (`24.15+` önerilir) ve `npm`

### 1. Depoyu Klonlayın ve Ortam Dosyasını Hazırlayın

```bash
git clone https://github.com/ibrahimturkoz/SarjAI.git
cd SarjAI
```

İsteğe bağlı olarak `.env.example` şablonunu `.env` olarak kopyalayabilirsiniz (varsayılan değerlerle `.env` olmadan da doğrudan çalışır):

```bash
# Linux / macOS
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

`.env.example` içeriği:

```dotenv
DEMO_MODE=true
LLM_ENABLED=true
LLM_API_KEY=
LLM_MODEL=
LLM_MAX_TOKENS=600
ALLOWED_ORIGINS=http://localhost:5173
SIM_SEED=42
RATE_LIMIT_PER_MIN=30
```

> **Not:** `LLM_API_KEY` boş bırakıldığında veya `LLM_ENABLED=false` olduğunda ajan otomatik olarak deterministik kural tabanlı XAI motoruyla çalışır.

### 2. Bağımlılıkları Yükleyin

```bash
# Python sanal ortamı ve backend bağımlılıkları (Linux / macOS)
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt ruff mypy pytest pip-audit

# Windows PowerShell için:
python -m venv .venv
.\.venv\Scripts\pip install -r backend/requirements.txt ruff mypy pytest pip-audit

# Frontend bağımlılıkları
cd frontend
npm install
cd ..
```

### 3. Uygulamayı Başlatın

Tek komutla hem FastAPI sunucusunu (`http://localhost:8000`) hem de Vite geliştirme sunucusunu (`http://localhost:5173`) başlatabilirsiniz:

```bash
# Linux / macOS
make dev

# Windows PowerShell / CMD
.\make.cmd dev
```

- **Web Arayüzü (Dashboard):** `http://localhost:5173`
- **Etkileşimli OpenAPI (Swagger) Dokümantasyonu (`DEMO_MODE=true` iken):** `http://localhost:8000/api/docs`

### 4. Kalite Kapılarını Çalıştırın

```bash
# Lint + Statik Tip Kontrolü + Birim/Bileşen Testleri + Üretim Derlemesi
make lint test          # Windows: .\make.cmd lint test

# Bağımlılık Güvenlik Denetimi (pip-audit + npm audit)
make audit              # Windows: .\make.cmd audit
```

---

## 📡 API Dokümantasyonu

Tüm uç noktalar Pydantic v2 şemalarıyla doğrulanır ve hız sınırlayıcı (`SlidingWindowRateLimiter`) koruması altındadır.

| Metod | Yol (Endpoint) | Kaynak Modül | Açıklama |
|---|---|---|---|
| `GET` | `/api/health` | `routes.py` | Servis sağlık durumunu, aktif fazı (`9-hardening-demo`) ve `demo_mode` bayrağını döndürür. |
| `GET` | `/api/state` | `routes.py` | İlk yükleme için anlık koridor durumunu (50 istasyon, 5 araç, tick, seed) döndürür. |
| `POST` | `/api/scenarios/trigger` | `routes.py` | `DEMO_MODE=true` iken anomali senaryosu tetikler, denetim kaydı düşer ve WS üzerinden delta yayınlar. |
| `POST` | `/api/models/range` | `models_routes.py` | Hız, eğim, sıcaklık ve yağış koşullarına göre dinamik menzil (v1/v2) ve güven skoru hesaplar. |
| `POST` | `/api/models/charging` | `models_routes.py` | `%80 SoC` tapering dahil DC CC-CV şarj eğrisi noktalarını, süreyi ve TL maliyetini hesaplar. |
| `POST` | `/api/models/occupancy` | `models_routes.py` | Saatlik baz yoğunluk ve anlık kuyruk regresyonuyla tahmini doluluk ve bekleme süresi üretir. |
| `POST` | `/api/routing/plan` | `routing_routes.py` | `fastest`, `economical` veya `safe` stratejisine göre İstanbul–Ankara koridor DP şarj planı çıkarır. |
| `POST` | `/api/agent/recommend` | `agent_routes.py` | En az 3 alternatif istasyonu puanlar, düşünme zinciri ve allowlist LLM / kural tabanlı öneri döndürür. |
| `POST` | `/api/agent/replan` | `agent_routes.py` | Anomali veya strateji değişiminde eski-yeni rota fark analiziyle canlı yeniden planlama üretir. |
| `GET` | `/api/simulation/control` | `telemetry_routes.py` | Anlık simülasyon hız çarpanını (`1x/2x/5x`), duraklatma durumunu ve `tick`/`seed` bilgisini verir. |
| `POST` | `/api/simulation/control` | `telemetry_routes.py` | Simülasyonu duraklatır, devam ettirir, hızını değiştirir, tek adım ilerletir veya `seed` sıfırlar. |
| `GET` | `/api/telemetry/profile/{vehicle_id}` | `telemetry_routes.py` | Seçili araç için CC-CV `%80` tapering diz metriklerini ve koridor SoC/rakım profilini üretir. |
| `GET` | `/api/audit/events` | `audit_routes.py` | Append-only SQLite denetim günlüğündeki olayları araç ve kategori filtresiyle listeler. |
| `GET` | `/api/audit/export` | `audit_routes.py` | SHA-256 doğrulamalı sefer analiz raporunu `.json` veya `.md` (`format=md`) olarak indirir. |
| `GET` | `/api/demo/presets` | `demo_routes.py` | 3 tek-tık rehberli demo senaryosunun meta verilerini listeler. |
| `POST` | `/api/demo/run` | `demo_routes.py` | Seçilen rehberli demo senaryosunu tüm alt sistemler boyunca uçtan uca çalıştırır. |
| `WS` | `/ws/live` | `ws.py` | Origin allowlist kontrolü sonrası başlangıç `snapshot` ve periyodik `delta` telemetri akışı sağlar. |

---

## 🎬 Rehberli Demo (`%100` Çevrimdışı)

Faz 9 kapsamında eklenen 3 rehberli demo senaryosu internet bağlantısı veya LLM API anahtarı gerektirmeden hem arayüzden hem de komut satırından çalıştırılabilir (ayrıntılar için bkz. [`docs/DEMO_KILAVUZU.md`](docs/DEMO_KILAVUZU.md)):

1. **Normal Koridor Seyri (`normal_cruise`):** `Seed 42` ile 50 istasyon ve 5 araç başlatılır; `Araç #1` için `fastest` stratejisinde 5 aday puanlanır, XAI düşünme zinciri ve CC-CV `%80` tapering profili üretilir.
2. **Bolu Dağı Kritik Batarya (`bolu_critical_battery`):** `Araç #2` bataryası Bolu tırmanışı ve kar (`snow`) koşulunda `%14 SoC` kritik düzeyine çekilir; ajan otomatik olarak `safe` (`%5 SoC` tamponlu) stratejiye geçip yeni şarj planı oluşturur.
3. **Hedef İstasyon Arızası & Anlık Replan (`target_station_fault_replan`):** Önerilen birincil şarj istasyonu anlık `faulted` duruma geçirilir; arızalı durak dışlanarak en yüksek puanlı alternatif istasyona milisaniyeler içinde yeniden planlama yapılır ve haritada eski/yeni rota farkı çizilir.

### Komut Satırından Doğrulama

```bash
python backend/scripts/run_guided_demo.py
```

### Web Arayüzünden Çalıştırma

`make dev` (veya `.\make.cmd dev`) ile uygulamayı başlattıktan sonra `http://localhost:5173` adresindeki **"Rehberli Jüri & Sunum Demosu (3 Tek-Tık Senaryo)"** panelinden herhangi bir senaryoyu tek tıkla tetikleyebilir, ardından **"Karar Denetim Günlüğü ve Sefer Raporu"** panelinden karar adımlarını inceleyip `.md` veya `.json` raporu indirebilirsiniz.

---

## 🤝 Katkıda Bulunma (Contributing)

Katkı süreçleri [`docs/BRANCH_STRATEJISI.md`](docs/BRANCH_STRATEJISI.md) ve [`RULES.md`](RULES.md) kurallarına tabidir:

1. **Branch Modeli (`main` ← `develop` ← `phase/N-ad` veya `feat/...`, `fix/...`):**
   - `main` dalı korumalıdır ve yalnızca etiketlenmiş kararlı sürümleri barındırır; doğrudan push yapılmaz.
   - Yeni özellik ve faz geliştirmeleri güncel `develop` dalından ayrılan izole branch'lerde (`phase/N-isim`, `feat/kisa-aciklama`, `fix/kisa-aciklama`) yürütülür ve `--no-ff` ile `develop` dalına birleştirilir.
2. **Kod Standartları:**
   - Tek dosya `≤ 300` satır, tek fonksiyon `≤ 40` satır sınırını aşmamalıdır.
   - Python'da tam tip ipuçları (`mypy --strict`) ve TypeScript'te `strict` mod (`any` yasak) zorunludur.
   - Kod içerisine hiçbir koşulda API anahtarı veya gizli bilgi yazılmaz (`.env` git'e eklenmez).
3. **Commit Konvansiyonu:**
   - Tüm commit mesajları **Conventional Commits** formatında olmalıdır:
     - Özellik: `feat(models): CC-CV şarj eğrisi eklendi`
     - Sürüm birleştirmesi: `chore(release): merge phase/9-hardening-demo into develop (v1.0.0)`
     - Dokümantasyon: `docs(readme): kurumsal README güncellendi`
4. **PR Öncesi Zorunlu Kalite Kapısı:**
   - PR açmadan önce yerel ortamda `make lint test audit` (Windows'ta `.\make.cmd lint test audit`) hatasız tamamlanmalıdır.

---

## 📄 Lisans

Depoda henüz bir `LICENSE` dosyası tanımlanmamıştır (lisans türü proje sahibi tarafından belirlenecektir).

---

## 👤 Yazar ve İletişim

- **Geliştirici:** İbrahim Türköz
- **GitHub:** [@ibrahimturkoz](https://github.com/ibrahimturkoz) · [ibrahimturkoz/SarjAI](https://github.com/ibrahimturkoz/SarjAI)
