<div align="center">

# ⚡ ŞarjAI
### Akıllı Menzil, CC-CV Şarj Fiziği ve Açıklanabilir (XAI) Çok Kriterli EV Rotalama Asistanı

[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=0B1220)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-Tailwind_CSS-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Offline Ready](https://img.shields.io/badge/Demo-%25100_Çevrimdışı_Çalışır-10B981?style=for-the-badge)](#)

<p align="center">
  <b>"Mevcut batarya, yol eğimi ve hava koşuluyla hedefe güvenle varabilir miyim?<br/>Hangi istasyonda yüzde kaça kadar şarj etmeliyim ve neden?"</b>
</p>

[Özellikler](#-öne-çıkan-mühendislik-özellikleri) •
[Sistem Mimarisi](#-sistem-mimarisi) •
[Hızlı Başlangıç](#-hızlı-başlangıç) •
[10 Fazlı Yol Haritası](#-10-faz--10-branch-yol-haritası) •
[Kalite ve Güvenlik](#-performans-bütçeleri-ve-güvenlik) •
[Dokümantasyon](#-dokümantasyon-rehberi)

</div>

---

## 🎯 Proje Vizyonu ve Çözdüğü Problemler

Geleneksel elektrikli araç (EV) navigasyonları sabit fabrika (WLTP) menzil verilerine, doğrusal şarj süresi varsayımlarına ve kara kutu önerilere dayanır. **ŞarjAI**, İstanbul–Ankara otoyol koridoru (Bolu Dağı eğim profili dahil) üzerinde gerçekçi fiziksel modeller, istasyon kuyruk tahmini ve açıklanabilir yapay zeka (XAI) karar mekanizmasını birleştiren yeni nesil bir rota ve şarj planlama asistanıdır.

Tohumlu (*seeded*) deterministik simülasyon motoru sayesinde harici API veya internet bağlantısı gerektirmeden **%100 çevrimdışı ve tekrarlanabilir** olarak çalışır.

| Geleneksel Yaklaşımlardaki Eksik | ⚡ ŞarjAI Mühendislik Çözümü |
| :--- | :--- |
| **Sabit WLTP menzil varsayımı** | Hız (aerodinamik sürüklenme), yol eğimi (Bolu Dağı tırmanış/rejenerasyon) ve ortam sıcaklığına duyarlı **Dinamik Menzil Modeli** |
| **Doğrusal şarj süresi yanılgısı** | `%80 SoC` sonrasında üstel güç düşüşünü (*tapering*) hesaba katan gerçekçi **DC CC-CV Şarj Eğrisi Fiziği** |
| **Anlık/statik soket bilgisi** | Saat/gün yoğunluğu ve kuyruk eğilimi regresyonu ile **varış anındaki bekleme süresi tahmini** |
| **Tek boyutlu rota önerisi** | 3 ayrı optimizasyon modu: **🚀 En Hızlı** *(yol+bekleme+şarj)*, **💰 En Ekonomik** *(TL/kWh)* ve **🛡️ En Güvenli** *(yüksek SoC tamponu)* |
| **Kara kutu AI / LLM bağımlılığı** | Önce **deterministik kural tabanlı puanlama**, üzerinde şema doğrulamalı **olay-bazlı LLM gerekçe katmanı** ve adım adım **XAI Düşünme Paneli** |

---

## ✨ Öne Çıkan Mühendislik Özellikleri

- **🔋 Gerçekçi Fizik ve Batarya Modellemesi:** Sabit akım / sabit gerilim (**CC-CV**) hızlı şarj simülasyonu ile `%80`'de yola devam etmekle `%100`'ü beklemek arasındaki zaman-maliyet ödünleşimini matematiksel olarak optimize eder.
- **🗺️ Canlı Koridor Simülasyonu & WebSocket Delta Akışı:** 50 şarj istasyonu ve çoklu araç filosunu düşük CPU tüketimiyle (< %10) simüle eder; yalnızca değişen durumları (*delta*) `requestAnimationFrame` gruplamasıyla ≤ 1 saniyede haritaya yansıtır.
- **🧠 Hibrit Karar Ajanı (Rule-First + Event-Driven LLM):** Her simülasyon adımında LLM çağırmak yerine yalnızca anomali ve karar anlarında devreye girer. LLM devre dışı veya erişilemez olduğunda sıfır kesintiyle kural tabanlı motora (*fallback*) döner.
- **🔍 Açıklanabilir Yapay Zeka (XAI) & Denetim İzi:** Önerilen istasyonu en az 3 alternatifle karşılaştırır; puan kırılımını, düşünme adımlarını ve anomali sonrası otomatik yeniden planlama (*replan*) kararlarını kullanıcıya şeffaf biçimde sunar.
- **🧪 DEMO Senaryo Tetikleme Paneli:** *Normal Sürüş*, *Kritik Batarya Anomalisi* ve *Hedef İstasyon Arızası* senaryolarını tek tıkla tetikleyerek ≤ 5 saniye içinde canlı rota adaptasyonunu gösterir.
- **♿ Erişilebilir ve Modern Arayüz:** WCAG 2.2 AA kontrast uyumu, renk körü dostu göstergeler (*renk + ikon + Türkçe metin*), tam klavye navigasyonu ve Açık/Koyu tema desteği.

---

## 🏗️ Sistem Mimarisi

ŞarjAI, uçtan uca tip güvenli (**Pydantic v2 ↔ Zod**) 6 katmanlı modüler bir monorepo mimarisi üzerine inşa edilmiştir:

```mermaid
flowchart LR
    subgraph SIM["1. Simülasyon Katmanı"]
        S1["Seed'li Koridor Motoru<br/>(50 İstasyon · Araç Filosu)"]
        S2["Senaryo Tetikleyici<br/>(Arıza · Kritik SoC · Kuyruk)"]
    end

    subgraph MOD["2. Fizik & Tahmin Modelleri"]
        M1["Dinamik Menzil v1/v2<br/>(Hız · Eğim · Sıcaklık)"]
        M2["DC CC-CV Şarj Eğrisi<br/>(%80 Tapering Analizi)"]
        M3["Doluluk & Kuyruk Tahmini<br/>(TTL Önbellekli)"]
    end

    subgraph ROUTE["3. Rotalama & 4. Karar Ajanı"]
        R1["Çok Kriterli Koridor Grafı<br/>(En Hızlı · Ekonomik · Güvenli)"]
        A1["Kural Tabanlı Puanlayıcı<br/>(Deterministik Fallback)"]
        A2["Olay Bazlı LLM Katmanı<br/>(Allowlist + Şema Doğrulama)"]
    end

    subgraph API["5. Güvenli API & Denetim"]
        G1["FastAPI + Origin Korumalı<br/>WebSocket Delta Akışı"]
        G2["SQLite Karar Denetim<br/>Günlüğü (Audit Log)"]
    end

    subgraph UI["6. Canlı Dashboard (React + TS)"]
        U1["Kümelemeli Leaflet Harita<br/>(Eski vs Yeni Rota)"]
        U2["XAI Düşünme Zinciri &<br/>SVG Şarj/Eğim Grafikleri"]
    end

    SIM --> MOD --> ROUTE
    R1 --> A1
    A1 <--> A2
    A1 --> API --> UI
    UI -- "Senaryo / Strateji Seçimi" --> API
```

### 🛠️ Teknoloji Yığını

| Katman | Teknolojiler |
| :--- | :--- |
| **Backend** | Python 3.12+, FastAPI, Pydantic v2, Pydantic Settings, WebSockets, SQLite (Audit Log), Uvicorn |
| **Frontend** | React 18, TypeScript (`strict`, sıfır `any`), Vite, Tailwind CSS, Zod, Leaflet (Lazy-Loaded), Lucide Icons |
| **AI & Modeller** | Deterministik Çok Kriterli Karar Motoru, Olay-Bazlı LLM Tool-Calling (Allowlist + JSON Schema), CC-CV Fizik Motoru |
| **Kalite & Güvenlik** | Ruff, Mypy, Pytest, Vitest, ESLint, Prettier, Gitleaks (Pre-commit), `pip-audit`, `npm audit`, GitHub Actions CI |

---

## 🚀 Hızlı Başlangıç

### Ön Koşullar
- **Python** `3.12+`
- **Node.js** `20+` ve `npm`
- **Git** *(İsteğe bağlı: `make` veya Windows için yerleşik `make.cmd`)*

### 1. Depoyu Klonlayın ve Ortam Değişkenlerini Hazırlayın
```bash
git clone https://github.com/ibrahimturkoz/SarjAI.git
cd SarjAI

# Örnek ortam dosyasını kopyalayın (.env asla git'e eklenmez)
cp .env.example .env
```
> **Not:** `LLM_API_KEY` boş bırakıldığında veya `LLM_ENABLED=false` yapıldığında sistem hiçbir hata vermeden **%100 çevrimdışı kural tabanlı karar motoruyla** çalışır.

### 2. Bağımlılıkları Kurun
```bash
# Backend sanal ortamı ve paketler
python -m venv .venv
# Linux/macOS: source .venv/bin/activate  |  Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# Frontend paketleri
cd frontend && npm install && cd ..
```

### 3. Tek Komutla Çalıştırın
**Linux / macOS:**
```bash
make dev
```

**Windows (PowerShell / CMD):**
```powershell
.\make.cmd dev
```
- **Frontend Dashboard:** `http://localhost:5173`
- **Backend API & OpenAPI Docs:** `http://localhost:8000/docs`
- **Canlı WebSocket Akışı:** `ws://localhost:8000/ws/telemetry`

### 4. Kalite Kapılarını Çalıştırın (Lint, Tip, Test & Güvenlik)
```bash
make lint test audit      # Windows için: .\make.cmd lint test audit
```

---

## 🗺️ 10 Faz / 10 Branch Yol Haritası

Proje, her fazın kendi izole Git branch'inde geliştirildiği, kalite ve güvenlik kapılarından (`lint + test + audit`) geçtikten sonra `develop` üzerinden sürüm etiketi (`tag`) aldığı **10 fazlı modüler mühendislik disipliniyle** yürütülmektedir:

```mermaid
flowchart TD
    F0["Faz 0: Temel & Şemalar (v0.1.0)"] --> F1["Faz 1: Seed'li Koridor Simülatörü (v0.2.0)"]
    F1 --> F2["Faz 2: Canlı Harita & WS Delta Akışı (v0.3.0)"]
    F2 --> F3["Faz 3: Menzil, CC-CV Şarj & Doluluk Modelleri (v0.4.0)"]
    F3 --> F4["Faz 4: Çok Kriterli Rotalama Motoru (v0.5.0)"]
    F4 --> F5["Faz 5: Kural + LLM Karar Ajanı (v0.6.0)"]
    F5 --> F6["Faz 6: XAI Paneli & Canlı Replan UI (v0.7.0)"]
    F6 --> F7["Faz 7: SVG Telemetri Grafikleri & Hız Kontrolü (v0.8.0)"]
    F7 --> F8["Faz 8: SQLite Karar Denetim Günlüğü (v0.9.0)"]
    F8 --> F9["Faz 9: Sağlamlaştırma, E2E Demo & Teslim (v1.0.0)"]
```

| Faz | Branch | Ana Çıktı | Hedef Tag |
| :---: | :--- | :--- | :---: |
| **0** | `phase/0-foundation` | Pydantic v2 / Zod ortak şemaları, monorepo iskeleti, güvenlik başlıkları, CI | `v0.1.0` |
| **1** | `phase/1-simulator` | Seed'li 50 istasyon + araç koridor simülatörü ve anomali senaryo motoru | `v0.2.0` |
| **2** | `phase/2-dashboard` | Kümelemeli Leaflet harita, WebSocket delta akışı ve `DEMO_MODE` tetikleme paneli | `v0.3.0` |
| **3** | `phase/3-models` | Dinamik menzil (v1/v2), **CC-CV DC şarj eğrisi (`%80` tapering)**, doluluk tahmini | `v0.4.0` |
| **4** | `phase/4-routing-engine` | Çok kriterli koridor rotalama (`En Hızlı` / `En Ekonomik` / `En Güvenli`) | `v0.5.0` |
| **5** | `phase/5-agent-core` | Kural tabanlı karar ajanı + olay-bazlı LLM gerekçe katmanı ve çoklu istasyon puanlama | `v0.6.0` |
| **6** | `phase/6-explain-replan` | XAI düşünme zinciri paneli, haritada eski/yeni rota çizimi ve ≤ 5 sn otomatik replan | `v0.7.0` |
| **7** | `phase/7-telemetry-analytics` | Etkileşimli SVG CC-CV şarj & SoC-eğim grafikleri, `1x/2x/5x/Duraklat` kontrolü | `v0.8.0` |
| **8** | `phase/8-audit-replay` | SQLite karar denetim günlüğü (*Audit Log*) ve indirilebilir sefer analiz raporu | `v0.9.0` |
| **9** | `phase/9-hardening-demo` | 3 rehberli demo senaryosu, Lighthouse/WCAG/güvenlik denetimi ve üretim teslimi | `v1.0.0` |

> 💡 **Geliştirme Notu:** Aktif geliştirme aşamalarını incelemek için `develop` ve ilgili `phase/*` branch'lerine göz atabilirsiniz.

---

## 🛡️ Performans Bütçeleri ve Güvenlik İlkeleri

ŞarjAI katı mühendislik bütçeleri ve **savunma derinliği (*Defense-in-Depth*)** prensipleriyle geliştirilir:

### ⚡ Performans Hedefleri
- **Anomali → Yeni Rota & Gerekçeli Öneri:** `≤ 5 saniye`
- **WebSocket Delta → Harita Güncellemesi:** `≤ 1 saniye`
- **Fizik/Tahmin Modeli Yanıt Süresi (p95):** `< 50 ms` *(TTL önbellekli)*
- **Koridor Rota Optimizasyonu (p95):** `< 30 ms` *(50 istasyon üzerinde)*
- **Frontend Başlangıç Paketi (Initial JS):** `≤ 250 KB` *(gzip, harita lazy-loaded)*
- **LLM Token Bütçesi:** Tek karar çağrısı bağlamı `≤ 2.000 token`

### 🔒 Güvenlik Standartları
- **Sıfır Sır Sızıntısı:** API anahtarları yalnızca backend `.env` üzerinden okunur; `gitleaks` pre-commit ve CI katmanında zorunludur.
- **Sıkı Girdi/Çıktı Doğrulaması:** Tüm REST, WebSocket ve LLM çıktıları sınır değerleriyle Pydantic v2 ve Zod şemalarından geçer.
- **Ağ Koruması:** `CORS *` yasaktır; açık origin izin listesi (*allowlist*), IP bazlı hız sınırlama (*rate-limiting*) ve CSP/güvenlik başlıkları uygulanır.
- **Prompt-Injection Savunması:** Kullanıcı metni doğrudan araç (*tool*) parametrelerine geçirilmez; LLM yalnızca izin verilen salt-okunur araçları çağırabilir ve geçersiz şemada otomatik kural tabanlı *fallback* devreye girer.

---

## 📂 Dokümantasyon Rehberi

Depodaki tüm mimari kararlar, kurallar ve faz planları modüler olarak belgelendirilmiştir:

```text
SarjAI/
├── README.md                     # Proje vitrini ve genel bakış
├── ROADMAP.md                    # Faz bazlı görevler ve kabul kriterleri
├── RULES.md                      # Güvenlik, performans, UI/UX ve kod standartları
├── AGENTS.md                     # AI ajan geliştirme kuralları özeti
├── .env.example                  # Örnek ortam değişkenleri şablonu
└── docs/
    ├── PROJE_RAPORU.md           # Yönetici özeti, mimari detaylar ve risk matrisi
    ├── BRANCH_STRATEJISI.md      # Git akışı, PR kuralları ve Conventional Commits
    ├── CONTEXT.md                # Canlı proje hafızası (≤ 15 satır)
    ├── ANTIGRAVITY_KULLANIM.md   # Ajan tabanlı geliştirme iş akışı rehberi
    └── phases/                   # Her faz için izole bağlam paketleri (phase-N.md)
```

---

<div align="center">
  <sub><b>ŞarjAI</b> — Güvenli, fiziksel gerçekçiliğe dayalı ve açıklanabilir elektrikli araç rotalama deneyimi.</sub>
</div>
