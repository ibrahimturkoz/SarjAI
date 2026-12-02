# Branch Stratejisi

```
main        ●────────────────────────●────────●   (yalnız tag'li, kararlı sürümler)
             \                      /        /
develop       ●──●────●────●───●───●────●───●     (entegrasyon)
                  \  /      \ /
phase/N-ad         ●─●─●     ●─●                  (faz branch'i)
                    \ /
feat/…, fix/…        ●                            (kısa ömürlü, ≤ 2 gün)
```

## Branch Listesi
| Branch | Faz | Tag (merge sonrası) |
|---|---|---|
| `phase/0-foundation` | Temel | `v0.1.0` |
| `phase/1-simulator` | Simülatör | `v0.2.0` |
| `phase/2-dashboard` | Dashboard | `v0.3.0` |
| `phase/3-models` | Modeller | `v0.4.0` |
| `phase/4-agent-core` | Ajan çekirdeği | `v0.5.0` |
| `phase/5-explain-replan` | Açıklanabilirlik + yeniden planlama | `v0.6.0` |
| `phase/6-hardening-demo` | Sağlamlaştırma + demo | `v1.0.0` |

## Kurallar
1. Faz branch'i, bir önceki faz `develop`'a birleştikten sonra `develop`'tan açılır.
2. Faz içi işler `feat/<faz>-<ad>` branch'lerinde yapılır, faz branch'ine **squash** edilir.
3. Faz → `develop` PR'ı: kabul kriterleri + CI yeşil + PR şablonu tamam.
4. `develop` → `main` yalnızca faz 6 sonunda (ve istenirse her faz sonunda) yapılır.
5. Acil hata: `fix/…` → `develop` (+ gerekirse `main`).

## Commit Örnekleri
```
feat(simulator): istasyon arıza olasılığı eklendi
fix(ws): geçersiz mesaj şeması reddediliyor
perf(map): işaretçi kümeleme
docs(context): faz 3 özeti
```

## Komutlar
```bash
git checkout develop && git pull
git checkout -b phase/1-simulator
git checkout -b feat/1-vehicle-battery
# iş bitince
git checkout phase/1-simulator && git merge --squash feat/1-vehicle-battery
git commit -m "feat(simulator): araç batarya tüketimi"
```
