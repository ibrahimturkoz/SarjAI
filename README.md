# ŞarjAI — Akıllı Menzil ve Şarj Rotalama Asistanı
## Proje Yol Haritası, Kurallar ve 10 Fazlı Geliştirme Planı

Bu depo, ŞarjAI elektrikli araç rota, **CC-CV hızlı şarj fiziği** ve **açıklanabilir AI karar asistanı** projesinin kaynak kodlarını, **10 fazlı yol haritasını, geliştirme kurallarını ve branch stratejisini** içerir.
Öncelikli kriterler: **Güvenlik · Hız/Performans · UI/UX · Fiziksel Gerçekçilik · Token Dostu Mimari · Modern Şablon**

| Dosya | İçerik |
|---|---|
| `docs/PROJE_RAPORU.md` | Kapsamlı proje raporu (özet, mimari, 10 faz planı, CC-CV & rotalama fiziği, riskler) |
| `ROADMAP.md` | 10 faz, her faz = 1 branch, görev/çıktı/kabul kriterleri |
| `RULES.md` | Güvenlik, performans, UX, token, kod ve Git kuralları |
| `docs/schema.md` | Pydantic v2 (Backend) ve Zod (Frontend) ortak veri şeması sözleşmesi |
| `.agents/rules/`, `.agent/workflows/` | Antigravity kuralları (çekirdek, güvenlik, UI/performans) |
| `AGENTS.md` | AI kod asistanı için kısa kural dosyası |
| `docs/BRANCH_STRATEJISI.md` | 10 fazlı branch, commit, PR ve tag kuralları |
| `docs/phases/phase-N.md` | Her faz için tek sayfalık bağlam paketi (`phase-0` … `phase-9`) |
| `docs/CONTEXT.md` | Projenin kısa canlı hafızası (≤ 15 satır) |
| `docs/DEMO_KILAVUZU.md` | %100 çevrimdışı 3 tek-tık rehberli sunum & jüri demo kılavuzu |
| `.github/workflows/ci.yml` | Otomatik Backend, Frontend ve Sır Taraması CI hattı |

## Faz ve Branch Planı (10 Fazlı Gantt Şeması)

Her faz izole olarak **kendi Git branch'inde** geliştirilir, lint/test/güvenlik denetimlerinden geçtikten sonra `develop` branch'ine birleştirilir ve sürüm etiketi (`tag`) alır.

```mermaid
gantt
    title ŞarjAI — 10 Faz / 10 Branch Geliştirme Takvimi (4 Hafta Kapsamlı Plan)
    dateFormat  YYYY-MM-DD
    axisFormat  %d/%m
    excludes    weekends

    section Hafta 1 (Altyapı ve Canlı Akış)
    Faz 0 - Temel ve Şemalar (phase/0-foundation, 4s)                     :done, f0, 2026-12-09, 1d
    Faz 1 - Koridor Simülatörü (phase/1-simulator, 6s)                    :done, f1, after f0, 2d
    Faz 2 - Canlı Harita ve WS Delta (phase/2-dashboard, 12s)             :done, f2, after f1, 2d

    section Hafta 2 (Fiziksel Modeller ve Rotalama)
    Faz 3 - Menzil, CC-CV Şarj Eğrisi ve Doluluk (phase/3-models, 10s)    :done, f3, after f2, 2d
    Faz 4 - Çok Kriterli Rotalama Motoru (phase/4-routing-engine, 10s)    :done, f4, after f3, 3d

    section Hafta 3 (AI Ajan ve Açıklanabilirlik)
    Faz 5 - Kural + LLM Karar Ajanı (phase/5-agent-core, 12s)             :done, f5, after f4, 3d
    Faz 6 - XAI Paneli ve Canlı Replan UI (phase/6-explain-replan, 10s)   :done, f6, after f5, 2d

    section Hafta 4 (Telemetri, Denetim ve Teslim)
    Faz 7 - Şarj/SoC Grafikleri ve Hız Kontrolü (phase/7-telemetry-analytics, 8s) :done, f7, after f6, 2d
    Faz 8 - Karar Denetim Günlüğü ve Raporlama (phase/8-audit-replay, 6s)         :done, f8, after f7, 1d
    Faz 9 - Sağlamlaştırma, E2E Demo ve Teslim (phase/9-hardening-demo, 8s)       :done, f9, after f8, 2d
```

| Faz | Branch | Hafta | Efor | Ana Çıktı | Merge Sonrası Tag |
|---|---|---|---|---|---|
| Faz 0 | `phase/0-foundation` | Hafta 1 | 4 saat | Pydantic/Zod şemalar, monorepo iskeleti, Linter/Pre-commit, CI | `v0.1.0` ✅ |
| Faz 1 | `phase/1-simulator` | Hafta 1 | 6 saat | Seed'li 50 istasyon + 5 araç koridor simülatörü v1 | `v0.2.0` ✅ |
| Faz 2 | `phase/2-dashboard` | Hafta 1 | 12 saat | Kümelemeli Leaflet harita, WS delta akışı, DEMO senaryo paneli | `v0.3.0` ✅ |
| Faz 3 | `phase/3-models` | Hafta 2 | 10 saat | Dinamik menzil (v1/v2), **CC-CV DC şarj eğrisi (%80 tapering)**, doluluk tahmini | `v0.4.0` ✅ |
| Faz 4 | `phase/4-routing-engine` | Hafta 2 | 10 saat | Çok kriterli koridor rotalama (`En Hızlı` / `En Ekonomik` / `En Güvenli`) | `v0.5.0` ✅ |
| Faz 5 | `phase/5-agent-core` | Hafta 3 | 12 saat | Kural tabanlı karar ajanı + LLM gerekçe katmanı ve çoklu istasyon puanlama | `v0.6.0` ✅ |
| Faz 6 | `phase/6-explain-replan` | Hafta 3 | 10 saat | XAI düşünme zinciri paneli, haritada eski/yeni rota ve otomatik yeniden planlama | `v0.7.0` ✅ |
| Faz 7 | `phase/7-telemetry-analytics` | Hafta 4 | 8 saat | Etkileşimli CC-CV şarj & SoC-eğim SVG grafikleri, `1x/2x/5x/Duraklat` kontrolü | `v0.8.0` ✅ |
| Faz 8 | `phase/8-audit-replay` | Hafta 4 | 6 saat | Karar denetim günlüğü (SQLite Audit Log) ve indirilebilir sefer analiz raporu | `v0.9.0` ✅ |
| Faz 9 | `phase/9-hardening-demo` | Hafta 4 | 8 saat | 3 tek-tık rehberli demo senaryosu, E2E/güvenlik/erişilebilirlik denetimi | `v1.0.0` ✅ |

## Hızlı Başlangıç
```bash
# Tek komutla geliştirme sunucuları (Backend :8000 + Frontend :5173)
make dev          # Windows PowerShell için: .\make.cmd dev

# Tüm lint, tip kontrolü, birim test ve üretim derlemesi
make lint test    # Windows PowerShell için: .\make.cmd lint test
```
