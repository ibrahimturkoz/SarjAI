# Branch Stratejisi (10 Faz / 10 Branch)

```
main        ●────────────────────────────────────────●   (yalnız tag'li, kararlı sürümler)
             \                                      /
develop       ●──●────●────●────●────●────●────●───●     (entegrasyon: v0.1.0 … v1.0.0)
                  \  /      \  /      \  /
phase/N-ad         ●─●       ●─●       ●─●               (izole faz branch'leri: 0 … 9)
```

## Branch Listesi
| Branch | Faz | Odak | Tag (merge sonrası) |
|---|---|---|---|
| `phase/0-foundation` | Faz 0 — Temel | Şemalar, monorepo, CI | `v0.1.0` |
| `phase/1-simulator` | Faz 1 — Simülatör | Seed'li araç/istasyon fiziği | `v0.2.0` |
| `phase/2-dashboard` | Faz 2 — Dashboard | Leaflet kümeleme, WS delta, DEMO panel | `v0.3.0` |
| `phase/3-models` | Faz 3 — Modeller | Menzil v1/v2, CC-CV şarj eğrisi, doluluk | `v0.4.0` |
| `phase/4-routing-engine` | Faz 4 — Rotalama | En Hızlı / En Ekonomik / En Güvenli rota | `v0.5.0` |
| `phase/5-agent-core` | Faz 5 — Ajan Çekirdeği | Kural + LLM gerekçe ve istasyon puanlama | `v0.6.0` |
| `phase/6-explain-replan` | Faz 6 — XAI & Replan | Düşünme paneli, eski/yeni rota çizimi | `v0.7.0` |
| `phase/7-telemetry-analytics` | Faz 7 — Telemetri | CC-CV & SoC-eğim SVG grafikleri, hız kontrolü | `v0.8.0` |
| `phase/8-audit-replay` | Faz 8 — Denetim | SQLite karar günlüğü ve sefer raporu | `v0.9.0` |
| `phase/9-hardening-demo` | Faz 9 — Demo & Teslim | 3 rehberli demo, E2E test, son cila | `v1.0.0` |

## Kurallar
1. Her faz kendi `phase/N-...` branch'inde geliştirilir ve GitHub'da ayrı branch olarak korunur.
2. Bir faz tamamlandığında `make lint test audit` çalıştırılır, faz branch'ine push edilir ve `develop`'a `--no-ff` merge + sürüm etiketi (`v0.X.0`) ile entegre edilir.
3. Sıradaki faz branch'i güncel `develop` tabanını alarak başlar.
4. `develop` → `main` birleştirmesi Faz 9 sonunda `v1.0.0` etiketiyle yapılır.
5. Commit mesajları **Conventional Commits** standardındadır (`feat(models): CC-CV şarj eğrisi eklendi`).
