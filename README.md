<div align="center">

# ŞarjAI

**İstanbul–Ankara koridorunda fiziksel modelli şarj rotalama, açıklanabilir karar ajanı ve canlı telemetri asistanı**

[![Sürüm](https://img.shields.io/badge/sürüm-v1.0.0-0f766e?style=flat-square)](https://github.com/ibrahimturkoz/SarjAI/releases/tag/v1.0.0)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.10%20%7C%20CI%203.12-3776AB?style=flat-square&logo=python&logoColor=white)](pyproject.toml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.162.5-009688?style=flat-square&logo=fastapi&logoColor=white)](backend/requirements.txt)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=flat-square&logo=react&logoColor=black)](frontend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7.3%20strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](frontend/tsconfig.json)
[![CI](https://github.com/ibrahimturkoz/SarjAI/actions/workflows/ci.yml/badge.svg)](https://github.com/ibrahimturkoz/SarjAI/actions/workflows/ci.yml)

</div>

ŞarjAI, mevcut batarya, eğim ve hava koşuluyla hedefe güvenle varılıp varılamayacağını, hangi istasyonda yüzde kaça kadar şarj edilmesi gerektiğini ve kararın gerekçesini açıklar. Tohumlu (`seed=42`) simülasyon, CC-CV şarj fiziği, üç stratejili rota planı, kural tabanlı XAI ajanı ve değiştirilemez karar günlüğü sunar. Varsayılan kurulum **harici veritabanı, API anahtarı veya internet gerektirmez**. Araç, istasyon ve konum verileri simülasyondur.

---

## Neden ŞarjAI

| Yaygın yaklaşım | ŞarjAI çözümü |
|---|---|
| Sabit WLTP menzili | Hız, Bolu Dağı eğimi, sıcaklık ve yağışa duyarlı dinamik menzil (v1/v2) |
| Doğrusal şarj süresi | `%80 SoC` sonrası üstel güç düşüşünü (tapering) hesaplayan DC CC-CV eğrisi |
| Anlık doluluk | Saat/gün yoğunluğu ve kuyruk regresyonu ile varış anı bekleme tahmini |
| Tek boyutlu rota | **En Hızlı**, **En Ekonomik** (TL/kWh) ve **En Güvenli** (`%5 SoC` tabanı) |
| Kara kutu öneri | En az 3 adayın puanı, düşünme adımları ve SHA-256 özetli denetim izi |

Koridor geometrisi gerçek O-4 / D-750 güzergâhını izler. İstasyon, araç ve rota çizgisi bu yola bağlıdır (`backend/app/simulator/corridor_geo.py`).

---

## Özellikler

- **Sekmeli panel:** Genel Bakış, Filo ve İstasyonlar, Analiz, Karar Geçmişi. Yükleniyor, boş, hata ve başarı durumları; renk + ikon + metin; klavye ile sekme geçişi; açık/koyu tema.
- **Canlı harita:** `React.lazy` ile yüklenen Leaflet haritası, zoom kümeleme, eski rota (kesikli) ve yeni rota (düz) karşılaştırması.
- **WebSocket delta akışı:** Tam durum yerine yalnızca değişen alanlar yayınlanır; origin allowlist zorunludur.
- **Karar ajanı:** Deterministik çok kriterli puanlama önce çalışır. LLM yalnızca olay anında, allowlist araçlarla ve JSON şema doğrulamasıyla gerekçe üretir. Anahtar yoksa veya LLM kapalıysa kural motoru kesintisiz devam eder.
- **Telemetri:** Harici grafik kütüphanesi olmadan saf SVG CC-CV şarj eğrisi ve koridor SoC / rakım profili. Duraklat, `1x` / `2x` / `5x`, tek adım ve seed sıfırlama.
- **Denetim:** SQLite üzerinde `BEFORE UPDATE` / `BEFORE DELETE` tetikleyicileriyle korunan append-only kayıt, sır maskeleme, adım adım replay ve `.md` / `.json` sefer raporu.
- **Çevrimdışı demo:** Üç tek tık senaryo arayüzden veya `python backend/scripts/run_guided_demo.py` ile çalışır.

---

## Mimari

Katman bağımlılığı tek yönlüdür: simülasyon → modeller → rotalama → ajan → API → arayüz.

```mermaid
flowchart TB
    subgraph FE["Arayüz — React 18 + TypeScript strict + Vite + Zod"]
        UI["Sekmeli panel · lazy Leaflet · XAI · SVG telemetri · denetim"]
    end

    subgraph API["API — FastAPI + Pydantic v2"]
        SEC["CSP · CORS/WS allowlist · rate limit"]
        REST["REST /api/*"]
        WS["/ws/live snapshot + delta"]
    end

    subgraph CORE["Karar çekirdeği"]
        SIM["Seed'li koridor simülatörü · 50 istasyon · 5 araç"]
        MOD["Menzil v1/v2 · CC-CV · doluluk · TTL önbellek"]
        ROT["DP rota · fastest / economical / safe"]
        AGT["Kural puanı + olay tabanlı LLM · ≤ 2000 token"]
    end

    DB[("SQLite append-only denetim · SHA-256")]

    UI -->|"HTTP JSON"| SEC
    UI -->|"WS"| WS
    SEC --> REST
    REST --> SIM
    REST --> MOD
    REST --> ROT
    REST --> AGT
    WS --> SIM
    SIM --> MOD --> ROT --> AGT
    REST --> DB
    AGT --> DB
```

---

## Klasör yapısı

```
SarjAI/
├─ backend/app/          API, simülasyon, modeller, rota, ajan, şemalar
│  ├─ api/  simulator/  models/  routing/  agent/  schemas/  core/
├─ backend/tests/        Pytest
├─ backend/scripts/      Çevrimdışı rehberli demo
├─ frontend/src/
│  ├─ components/        Harita, kartlar, grafikler
│  ├─ features/          Sekme panelleri
│  ├─ hooks/             Panel ve simülasyon durumu
│  ├─ api/               HTTP / WebSocket istemcileri
│  ├─ schemas/           Zod sözleşmeleri
│  └─ lib/               Etiket, koridor, kümeleme, SVG matematiği
├─ docs/                 CONTEXT, şema, rehberler, faz notları
├─ .github/workflows/    CI
└─ Makefile  make.cmd  Dockerfile  .env.example
```

Ayrıntılı rehberler: [`docs/README.md`](docs/README.md).

---

## Teknoloji yığını

Sürümler [`backend/requirements.txt`](backend/requirements.txt), [`pyproject.toml`](pyproject.toml) ve [`frontend/package.json`](frontend/package.json) dosyalarından alınmıştır.

| Katman | Bileşenler |
|---|---|
| Backend | Python ≥ 3.10 (CI 3.12), FastAPI 0.162.5, Pydantic v2, Uvicorn, SQLite, httpx |
| Frontend | React 18.3, TypeScript 5.7 `strict`, Vite, Tailwind CSS, Zod 4, Leaflet, Lucide |
| Kalite | Ruff, Mypy `strict`, Pytest, Vitest, ESLint, Prettier, gitleaks, `pip-audit`, `npm audit` |

---

## Yol haritası

Her faz kendi branch'inde geliştirildi, kalite kapılarından sonra `develop` dalına alındı ve `v0.1.0` → `v1.0.0` etiketi aldı. Ayrıntı: [`ROADMAP.md`](ROADMAP.md) ve [`docs/guides/BRANCH_STRATEJISI.md`](docs/guides/BRANCH_STRATEJISI.md).

| Faz | Branch | Sürüm | Çıktı |
|---:|---|---|---|
| 0 | `phase/0-foundation` | `v0.1.0` | Şemalar, monorepo, güvenlik başlıkları, CI |
| 1 | `phase/1-simulator` | `v0.2.0` | Seed'li 50 istasyon + 5 araç simülasyonu |
| 2 | `phase/2-dashboard` | `v0.3.0` | Leaflet harita, WebSocket delta, demo paneli |
| 3 | `phase/3-models` | `v0.4.0` | Menzil, CC-CV eğrisi, doluluk tahmini |
| 4 | `phase/4-routing-engine` | `v0.5.0` | Üç stratejili DP şarj rotası |
| 5 | `phase/5-agent-core` | `v0.6.0` | Çok adaylı puanlama ve allowlist LLM |
| 6 | `phase/6-explain-replan` | `v0.7.0` | XAI paneli ve canlı yeniden planlama |
| 7 | `phase/7-telemetry-analytics` | `v0.8.0` | SVG telemetri ve simülasyon kontrolü |
| 8 | `phase/8-audit-replay` | `v0.9.0` | Append-only denetim ve sefer raporu |
| 9 | `phase/9-hardening-demo` | `v1.0.0` | Rehberli demo, yük ve güvenlik sertleştirmesi |

---

## Hızlı başlangıç

### Ön koşullar

- Python `>= 3.10` (`3.12` önerilir)
- Node.js `>= 22` (CI: Node 24) ve npm
- Git

### 1. Depoyu alın

```bash
git clone https://github.com/ibrahimturkoz/SarjAI.git
cd SarjAI
```

İsteğe bağlı ortam dosyası (varsayılanlarla `.env` olmadan da çalışır):

```bash
# Linux / macOS
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

`LLM_API_KEY` boşsa veya `LLM_ENABLED=false` ise ajan kural tabanlı motorda kalır. `.env` git'e eklenmez.

### 2. Bağımlılıkları kurun

```bash
# Linux / macOS
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt ruff mypy pytest pip-audit

# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\pip install -r backend/requirements.txt ruff mypy pytest pip-audit

cd frontend
npm install
cd ..
```

### 3. Uygulamayı başlatın

```bash
# Linux / macOS
make dev

# Windows
.\make.cmd dev
```

| Adres | Açıklama |
|---|---|
| `http://localhost:5173` | Canlı panel |
| `http://localhost:8000/api/docs` | OpenAPI (`DEMO_MODE=true` iken) |
| `ws://localhost:8000/ws/live` | Snapshot + delta telemetri |

### 4. Kalite kapılarını çalıştırın

```bash
make lint test          # Windows: .\make.cmd lint test
make audit              # Windows: .\make.cmd audit
```

---

## Rehberli demo

Ayrıntılar: [`docs/guides/DEMO_KILAVUZU.md`](docs/guides/DEMO_KILAVUZU.md).

1. **`normal_cruise`** — Seed 42 ile koridor başlar; Araç #1 için `fastest` stratejisinde adaylar puanlanır.
2. **`bolu_critical_battery`** — Bolu tırmanışı ve kar koşulunda SoC `%14` olur; ajan `safe` stratejiye geçer.
3. **`target_station_fault_replan`** — Önerilen istasyon `faulted` olur; arızalı durak dışlanır, alternatif istasyona yeniden plan yapılır.

```bash
python backend/scripts/run_guided_demo.py
```

Arayüzde **Hazır senaryolar** bölümünden aynı üç senaryoyu tek tıkla çalıştırın. **Karar Geçmişi** sekmesinden adımları izleyip raporu indirin.

---

## API

Tüm uçlar Pydantic v2 ile doğrulanır ve hız sınırına tabidir. Ortak sözleşme: [`docs/schema.md`](docs/schema.md).

| Yöntem | Yol | Açıklama |
|---|---|---|
| `GET` | `/api/health` | Sağlık, aktif faz, `demo_mode` |
| `GET` | `/api/state` | İlk yükleme snapshot'ı |
| `POST` | `/api/scenarios/trigger` | `DEMO_MODE=true` iken senaryo tetikler |
| `POST` | `/api/models/range` | Dinamik menzil (v1/v2) |
| `POST` | `/api/models/charging` | CC-CV süre ve maliyet |
| `POST` | `/api/models/occupancy` | Doluluk ve bekleme tahmini |
| `POST` | `/api/routing/plan` | `fastest` / `economical` / `safe` rota |
| `POST` | `/api/agent/recommend` | En az 3 adaylı şarj önerisi |
| `POST` | `/api/agent/replan` | Anomali veya strateji değişiminde yeniden plan |
| `GET` / `POST` | `/api/simulation/control` | Duraklat, hız, tek adım, seed |
| `GET` | `/api/telemetry/profile/{vehicle_id}` | CC-CV ve koridor SoC / rakım profili |
| `GET` | `/api/audit/events` | Denetim olayları |
| `GET` | `/api/audit/export` | SHA-256 doğrulamalı `.json` veya `.md` rapor |
| `GET` | `/api/demo/presets` | Rehberli demo listesi |
| `POST` | `/api/demo/run` | Seçilen demoyu uçtan uca çalıştırır |
| `WS` | `/ws/live` | Origin allowlist sonrası canlı akış |

---

## Kalite ve güvenlik

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) her PR ile `develop` ve `main` push'unda çalışır:

- Backend: `ruff`, `mypy --strict`, `pytest`, `pip-audit`
- Frontend: ESLint, Prettier, Vitest, üretim derlemesi, `npm audit --audit-level=high`
- Sırlar: gitleaks CLI (`v8.30.1`)

| Metrik | Hedef |
|---|---|
| Anomali → yeni öneri | ≤ 5 sn |
| WebSocket → ekran | ≤ 1 sn |
| Model tahmini p95 | < 50 ms |
| Rota planı p95 | < 30 ms |
| HTTP API p95 | ≤ 200 ms |
| LLM bağlamı | ≤ 2.000 token |
| Başlangıç JS (gzip) | ≤ 250 KB |

Güvenlik özeti: CORS ve WebSocket için `*` yasaktır; CSP, `X-Frame-Options: DENY` ve `Permissions-Policy` uygulanır; kullanıcı metni araç parametresine doğrudan geçmez; LLM çıktısı şemayla doğrulanır, aksi halde kural fallback devreye girer. Kurallar: [`RULES.md`](RULES.md).

---

## Katkı

1. `main` korumalıdır. Geliştirme `develop` üzerinden `phase/N-ad`, `feat/...` veya `fix/...` branch'lerinde yürür.
2. Dosya ≤ 300 satır, fonksiyon ≤ 40 satır; Python ve TypeScript'te tam tip zorunludur, `any` kullanılmaz.
3. Commit mesajları Conventional Commits biçimindedir: `feat(models): CC-CV şarj eğrisi eklendi`.
4. PR öncesi `make lint test audit` (Windows: `.\make.cmd lint test audit`) yeşil olmalıdır.

---

## Dokümantasyon ve lisans

[`docs/README.md`](docs/README.md) · [`docs/SarjAI_Web_Sunum.html`](docs/SarjAI_Web_Sunum.html) · [`docs/guides/DEMO_KILAVUZU.md`](docs/guides/DEMO_KILAVUZU.md) · [`docs/guides/PROJE_RAPORU.md`](docs/guides/PROJE_RAPORU.md) · [`docs/schema.md`](docs/schema.md) · [`docs/CONTEXT.md`](docs/CONTEXT.md) · [`RULES.md`](RULES.md) · [`ROADMAP.md`](ROADMAP.md)

Depoda henüz bir `LICENSE` dosyası yoktur. Lisans türü proje sahibi tarafından belirlenecektir.

**Yazar:** İbrahim Türköz · [@ibrahimturkoz](https://github.com/ibrahimturkoz) · [ibrahimturkoz/SarjAI](https://github.com/ibrahimturkoz/SarjAI)
