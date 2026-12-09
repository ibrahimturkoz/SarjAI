# ŞarjAI Yol Haritası — 7 Faz / 7 Branch (Antigravity ile 3 hafta + 1 hafta tampon)

Toplam: **~62 saat** (Antigravity ile) = **3 hafta çekirdek (haftada ~20 saat)** + **1 hafta tampon (~12 saat)**. Her faz kendi branch'inde geliştirilir, `develop`'a PR ile birleşir, faz sonunda tag atılır.

## Genel Bakış
| Faz | Branch | Hafta | Saat | Ana Çıktı | Öncelikli Kriter |
|---|---|---|---|---|---|
| 0 | `phase/0-foundation` | 1 | 4 | Şema + iskelet + Antigravity kuralları + CI | Güvenlik, Modern şablon |
| 1 | `phase/1-simulator` | 1 | 6 | Araç ve istasyon simülatörü v1 | Performans |
| 2 | `phase/2-dashboard` | 1–2 | 14 | Canlı harita, durum kartları, tetikleme paneli | UI/UX, Performans |
| 3 | `phase/3-models` | 2 | 8 | Menzil modeli, doluluk tahmini | Performans |
| 4 | `phase/4-agent-core` | 2–3 | 12 | Kural tabanlı ajan + LLM gerekçe, karşılaştırma | Güvenlik, Token |
| 5 | `phase/5-explain-replan` | 3 | 10 | Düşünme paneli, yeniden planlama, rota gösterimi | UI/UX |
| 6 | `phase/6-hardening-demo` | 3–4 | 8 + tampon | Cila, güvenlik taraması, demo, teslim | Hepsi |

**Haftalık dağılım:** H1 = F0 + F1 + F2'nin 10 saati · H2 = F2'nin kalanı + F3 + F4'ün 8 saati · H3 = F4'ün kalanı + F5 + F6 başı · H4 = tampon (hata düzeltme, prova, ekran kaydı, teslim).

Branch akışı: `main` ← `develop` ← `phase/*` ← `feat/*` (kısa ömürlü).

---

## Faz 0 — Temel (`phase/0-foundation`)
**Görevler**
- Veri şeması: `Vehicle`, `Station`, `Connector`, `Scenario`, `Recommendation` (Pydantic modelleri + `docs/schema.md`)
- Monorepo iskeleti: `backend/` (FastAPI), `frontend/` (React + Vite + TS), `docs/`, `.github/`
- Lint/format/test araçları: ruff, mypy, pytest, ESLint, Prettier, Vitest
- Pre-commit: gitleaks (gizli anahtar taraması), ruff, prettier
- CI: lint + test + `pip-audit` + `npm audit`
- `AGENTS.md`, `RULES.md`, `.env.example`

**Kabul kriterleri**
- [x] `make dev` ile backend + frontend tek komutla açılır
- [x] CI yeşil, repoda sızdırılmış sır yok
- [x] Şema dokümanı gözden geçirildi

## Faz 1 — Simülatör (`phase/1-simulator`)
**Görevler**: araç hareketi ve batarya tüketimi; istasyon doluluk/arıza mantığı; tohumlu (seeded) rastgelelik ile tekrarlanabilir senaryolar.

**Kabul kriterleri**
- [x] Aynı `seed` → aynı çıktı (demo tekrarlanabilirliği)
- [x] 50 istasyon + 5 araç simülasyonu CPU'da < %10
- [x] Birim test kapsamı ≥ %80 (simülatör)

## Faz 2 — Dashboard (`phase/2-dashboard`)
**Görevler**: Leaflet haritası; WebSocket akışı (delta mesaj); araç durum kartları; istasyon renk + ikon kodlaması; senaryo tetikleme paneli (batarya düşür, istasyon arızala); test ve düzeltme.

**Kabul kriterleri**
- [x] Harita güncelleme gecikmesi ≤ 1 sn
- [x] Başlangıç JS paketi ≤ 250 KB (gzip)
- [x] Yükleniyor / boş / hata durumları tasarlandı
- [x] Renk körü dostu (renk + ikon + metin), WCAG AA kontrast
- [x] WebSocket origin kontrolü ve mesaj şeması doğrulaması var

## Faz 3 — Modeller (`phase/3-models`)
**Görevler**: hız ve eğim faktörlü menzil modeli (v1); simüle hava faktörü (v2); geçmiş kullanıma dayalı doluluk tahmini (saat/gün ortalaması + basit regresyon).

**Kabul kriterleri**
- [ ] Model çıktısı `confidence` alanı içerir
- [ ] Tahmin çağrısı p95 < 50 ms (önbellekli)
- [ ] Girdi sınır kontrolü (negatif hız, %0–100 dışı batarya reddedilir)

## Faz 4 — Ajan Çekirdeği (`phase/4-agent-core`)
**Görevler**: önce **kural tabanlı fallback ajan**; ardından LLM tool-calling katmanı; çoklu istasyon karşılaştırması (süre = yol + bekleme + şarj); gerekçeli öneri.

**Kabul kriterleri**
- [ ] LLM kapalıyken sistem fallback ile çalışır
- [ ] Öneri ≥ 2 alternatif karşılaştırır ve gerekçe verir
- [ ] Araç izin listesi (allowlist) ve çıktı şema doğrulaması var
- [ ] Tek öneri için LLM bağlamı ≤ 2.000 token

## Faz 5 — Açıklanabilirlik ve Yeniden Planlama (`phase/5-explain-replan`)
**Görevler**: "düşünme adımları" paneli; anlık istasyon değişikliğine tepki; eski/yeni rota görselleştirme; uçtan uca test.

**Kabul kriterleri**
- [ ] Anomali → yeni öneri ≤ 5 sn
- [ ] Panel kademeli açılır (özet → detay), klavye ile gezilebilir
- [ ] Uçtan uca test: simülasyon → model → ajan → UI

## Faz 6 — Sağlamlaştırma ve Demo (`phase/6-hardening-demo`)
**Görevler**: UI cilası; edge-case testleri; güvenlik taraması; Lighthouse ölçümü; 3 demo senaryosu (normal, kritik batarya, istasyon arızası); sunum; yedek ekran kaydı.

**Kabul kriterleri**
- [ ] Lighthouse: Performans ≥ 90, Erişilebilirlik ≥ 95
- [ ] `pip-audit` / `npm audit` yüksek seviye açık yok
- [ ] Demo internetsiz çalışır
- [ ] `v1.0.0` tag'i atıldı, `main`'e birleşti

---

## Her Fazın "Bitti" Tanımı (Definition of Done)
1. Kabul kriterleri işaretlendi
2. Testler ve CI yeşil
3. `docs/CONTEXT.md` güncellendi (en fazla 15 satır)
4. PR şablonundaki güvenlik/performans/UX listesi dolduruldu
5. `develop`'a squash-merge + `v0.N.0` tag
