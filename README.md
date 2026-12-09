# ŞarjAI — Akıllı Menzil ve Şarj Rotalama Asistanı
## Proje Yol Haritası, Kurallar ve Faz Planı (Teslim Paketi)

Bu paket, ŞarjAI projesinin **faz bazlı yol haritasını, geliştirme kurallarını (rules) ve branch stratejisini** içerir.
Öncelikli kriterler: **Güvenlik · Hız/Performans · UI/UX · Token dostu yol haritası · Modern şablon**

| Dosya | İçerik |
|---|---|
| `docs/PROJE_RAPORU.md` | Profesyonel proje raporu (özet, mimari, fazlar, metrikler, riskler) |
| `ROADMAP.md` | 7 faz, her faz = 1 branch, görev/çıktı/kabul kriterleri |
| `RULES.md` | Güvenlik, performans, UX, token, kod ve Git kuralları |
| `.agents/rules/`, `.agent/workflows/` | Antigravity kuralları (çekirdek, güvenlik, UI/performans) |
| `docs/ANTIGRAVITY_KULLANIM.md` | Antigravity ile çalışma rehberi |
| `AGENTS.md` | AI kod asistanı (Antigravity) için kısa kural dosyası |
| `docs/BRANCH_STRATEJISI.md` | Branch, commit, PR ve merge kuralları |
| `docs/phases/phase-N.md` | Her faz için tek sayfalık "bağlam paketi" (token dostu) |
| `docs/CONTEXT.md` | Projenin kısa canlı hafızası (AI'a her seferinde bu verilir) |
| `templates/` | Klasör yapısı, `.env.example`, CI iş akışı |
| `.github/pull_request_template.md` | PR şablonu (güvenlik/performans/UX kontrol listesi) |

## Faz ve Branch Planı (Gantt Şeması)

Her faz izole olarak **kendi Git branch'inde** geliştirilir, test ve güvenlik kontrollerinden geçtikten sonra `develop` branch'ine PR ile birleştirilir ve sürüm etiketi (`tag`) alır.

```mermaid
gantt
    title ŞarjAI — 7 Faz / 7 Branch Geliştirme Takvimi (3 Hafta + 1 Hafta Tampon)
    dateFormat  YYYY-MM-DD
    axisFormat  %d/%m
    excludes    weekends

    section Hafta 1
    Faz 0 - Temel (phase/0-foundation, 4s)                           :active, f0, 2026-12-09, 1d
    Faz 1 - Simülatör (phase/1-simulator, 6s)                        :f1, after f0, 2d

    section Hafta 1-2
    Faz 2 - Dashboard (phase/2-dashboard, 14s)                       :f2, after f1, 4d

    section Hafta 2
    Faz 3 - Modeller (phase/3-models, 8s)                            :f3, after f2, 2d

    section Hafta 2-3
    Faz 4 - Ajan Çekirdeği (phase/4-agent-core, 12s)                 :crit, f4, after f3, 3d

    section Hafta 3
    Faz 5 - Açıklanabilirlik ve Replan (phase/5-explain-replan, 10s) :f5, after f4, 3d
    Faz 6 - Sağlamlaştırma ve Demo (phase/6-hardening-demo, 8s)      :f6, after f5, 2d

    section Hafta 4 (Tampon)
    Entegrasyon Testi, Güvenlik Denetimi ve v1.0.0 Teslim (12s)      :f7, after f6, 3d
```

| Faz | Branch | Hafta | Efor | Ana Çıktı | Merge Sonrası Tag |
|---|---|---|---|---|---|
| Faz 0 | `phase/0-foundation` | Hafta 1 | 4 saat | Şema + Monorepo iskeleti + Linter/Pre-commit + CI | `v0.1.0` |
| Faz 1 | `phase/1-simulator` | Hafta 1 | 6 saat | Araç ve istasyon simülatörü v1 (seed'li) | `v0.2.0` |
| Faz 2 | `phase/2-dashboard` | Hafta 1–2 | 14 saat | Canlı Leaflet harita, WS delta akışı, tetikleme paneli | `v0.3.0` |
| Faz 3 | `phase/3-models` | Hafta 2 | 8 saat | Dinamik menzil modeli ve doluluk tahmini | `v0.4.0` |
| Faz 4 | `phase/4-agent-core` | Hafta 2–3 | 12 saat | Kural tabanlı fallback ajan + LLM gerekçe katmanı | `v0.5.0` |
| Faz 5 | `phase/5-explain-replan` | Hafta 3 | 10 saat | Düşünme adımları paneli, dinamik yeniden planlama | `v0.6.0` |
| Faz 6 | `phase/6-hardening-demo` | Hafta 3–4 | 8 + 12 saat | UI cilası, güvenlik/erişilebilirlik denetimi, 3 demo senaryosu | `v1.0.0` |

## Hızlı Başlangıç
```bash
git init && git checkout -b main
git checkout -b develop
git checkout -b phase/0-foundation   # her faz için ayrı branch
```
