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
| `AGENTS.md` | AI kod asistanı (Antigravity) için kısa kural dosyası (`.cursorrules` ile aynı) |
| `docs/BRANCH_STRATEJISI.md` | Branch, commit, PR ve merge kuralları |
| `docs/phases/phase-N.md` | Her faz için tek sayfalık "bağlam paketi" (token dostu) |
| `docs/CONTEXT.md` | Projenin kısa canlı hafızası (AI'a her seferinde bu verilir) |
| `templates/` | Klasör yapısı, `.env.example`, CI iş akışı |
| `.github/pull_request_template.md` | PR şablonu (güvenlik/performans/UX kontrol listesi) |

## Hızlı Başlangıç
```bash
git init && git checkout -b main
git checkout -b develop
git checkout -b phase/0-foundation   # her faz için ayrı branch
```
