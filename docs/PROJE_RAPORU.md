# ŞarjAI — Proje Raporu
**Akıllı Menzil ve Şarj Rotalama Asistanı · Faz Bazlı Yol Haritası ve Geliştirme Kuralları**
Tarih: 2 Aralık 2026 · Süre: 3 hafta çekirdek + 1 hafta tampon (Antigravity ile ~62 saat)

---

## 1. Yönetici Özeti
ŞarjAI, elektrikli araç sürücülerine "yolu mevcut bataryayla güvenle tamamlayabilir miyim, hangi istasyon müsait, neden?" sorularının yanıtını **gerekçeli ve açıklanabilir** biçimde veren, yapay zeka destekli bir rota ve şarj planlama asistanıdır. Proje bir kavram kanıtıdır; kontrollü simülasyon verisiyle çalışır ve demo günü internet/API bağımlılığını ortadan kaldırır.

Bu rapor, projenin **7 faza** bölünmüş yol haritasını sunar. **Her faz ayrı bir Git branch'inde** geliştirilir ve beş temel kriter doğrultusunda kontrol edilir: **güvenlik, hız/performans, UI/UX, token dostu yol haritası, modern şablon**.

## 2. Problem ve Çözüm
| # | Mevcut eksik | ŞarjAI yaklaşımı |
|---|---|---|
| 1 | Doluluk bilgisi statik/gecikmeli | Gerçek zamanlı simülasyon + doluluk tahmini |
| 2 | Menzil WLTP'ye dayanıyor | Hız, eğim, hava faktörlü dinamik menzil |
| 3 | Tek istasyon önerisi | Çoklu senaryo karşılaştırması, dinamik yeniden planlama |
| 4 | Bekleme + şarj birlikte optimize edilmiyor | Toplam süre = yol + bekleme + şarj |
| 5 | Kara kutu öneri | Düşünme adımları paneli ile açıklanabilirlik |

## 3. Kapsam
**Kapsam içi:** veri simülasyonu, canlı dashboard, dinamik menzil modeli, doluluk tahmini, AI karar ajanı.
**Kapsam dışı:** gerçek araç/istasyon API'si, mobil uygulama, telemetri, IoT sensörleri, çok dilli/sesli destek.

## 4. Mimari
Dört katman: **Simülasyon → Model → AI Ajan → Sunum (Dashboard)**.
- Backend: Python 3.12, FastAPI, Pydantic v2
- Akış: WebSocket (delta mesajlar)
- Frontend: React + TypeScript + Vite + Tailwind + shadcn/ui, Leaflet
- Ajan: kural tabanlı fallback + LLM tool-calling (yalnız olay anında)
- Tahmin: basit istatistiksel model / regresyon

**Tasarım ilkesi:** önce kural tabanlı çözüm, LLM üzerine eklenir. Böylece LLM erişilemezse sistem çalışmaya devam eder.

## 5. Faz Planı ve Branch'ler (Antigravity ile Hızlandırılmış)
Geliştirme Google Antigravity (ajan tabanlı AI IDE) ile yapılacağı için iskelet, boilerplate, UI bileşeni ve test yazımı hızlanır; bu nedenle ilk planın 102 saatlik eforu yaklaşık **62 saate** indirilmiştir. Kod inceleme, güvenlik kontrolü, entegrasyon hataları ve demo provası AI ile kısalmadığı için ayrıca **1 haftalık tampon** korunur.

| Faz | Branch | Hafta | Saat | Çıktı |
|---|---|---|---|---|
| 0 | `phase/0-foundation` | 1 | 4 | Şema, iskelet, Antigravity kuralları, CI |
| 1 | `phase/1-simulator` | 1 | 6 | Simülatör v1 |
| 2 | `phase/2-dashboard` | 1–2 | 14 | Canlı dashboard + tetikleme paneli |
| 3 | `phase/3-models` | 2 | 8 | Menzil ve doluluk modelleri |
| 4 | `phase/4-agent-core` | 2–3 | 12 | Ajan çekirdeği, gerekçeli öneri |
| 5 | `phase/5-explain-replan` | 3 | 10 | Düşünme paneli, yeniden planlama |
| 6 | `phase/6-hardening-demo` | 3–4 | 8 | Cila, güvenlik, demo, teslim |
| | | **3 + 1** | **62** | |

Haftalık dağılım: H1 20 saat · H2 20 saat · H3 20 saat · H4 tampon (~12 saat).
Ayrıntılı görevler ve kabul kriterleri: `ROADMAP.md`. Antigravity çalışma düzeni: `docs/ANTIGRAVITY_KULLANIM.md`.

**Yapılabilirlik:** Plan, günde ~4 saat çalışmayla 3 haftada tamamlanabilir. Riskli kısım Faz 4'tür (ajan mantığı). Gecikme olursa önce rota görselleştirme ve görsel cila kısılır; ajan ve 3 demo senaryosu korunur.

## 6. Kriter Matrisi — Hangi Faz Neyi Karşılar?
| Kriter | Fazlar | Somut önlem |
|---|---|---|
| **Güvenlik** | 0, 2, 4, 6 | gitleaks, `.env`, girdi doğrulama, origin allowlist, rate limit, prompt-injection savunması, bağımlılık taraması, CSP |
| **Hız/Performans** | 1, 2, 3, 6 | delta WebSocket, önbellek, kümeleme, lazy-load, bütçeler (≤5 sn, ≤1 sn, ≤250 KB) |
| **UI/UX** | 2, 5, 6 | 4 durum tasarımı, renk+ikon+metin, WCAG AA, kademeli açıklama, duyarlı tasarım |
| **Token dostu** | Tüm fazlar | `AGENTS.md`, `CONTEXT.md`, faz bağlam dosyaları, küçük dosyalar, olay bazlı LLM, `max_tokens` |
| **Modern şablon** | 0 | Monorepo, TypeScript strict, ruff/mypy, CI, PR şablonu, Conventional Commits |

## 7. Başarı Metrikleri
| Metrik | Hedef | Doğrulama |
|---|---|---|
| Anomali → yeni öneri | ≤ 5 sn | E2E zamanlama testi |
| Öneri kalitesi | ≥ 2 alternatif + gerekçe | Ajan birim testi |
| Harici API bağımlılığı | Yok (demo) | İnternetsiz prova |
| Demo senaryosu | ≥ 3 (normal, kritik batarya, istasyon arızası) | Prova kaydı |
| WS → ekran | ≤ 1 sn | Ölçüm |
| Lighthouse | Perf ≥ 90, A11y ≥ 95 | Faz 6 |
| Test kapsamı | ≥ %80 çekirdek | CI |
| Zafiyet | Yüksek seviye yok | pip-audit, npm audit |

## 8. Güvenlik Yaklaşımı (Özet)
1. Sır yönetimi: `.env`, gitleaks, LLM anahtarı yalnız backend'de.
2. Girdi doğrulama: Pydantic + Zod, sınır değerleri.
3. Ağ: CORS/WebSocket origin allowlist, rate limit, güvenlik başlıkları.
4. LLM güvenliği: araç allowlist, şema doğrulamalı çıktı, fallback, kullanıcı metni araç parametresine geçmez.
5. Tedarik zinciri: lockfile, CI'da denetim.
6. Demo-only tetikleme paneli (`DEMO_MODE`).

## 9. Performans Yaklaşımı (Özet)
Delta mesajlar, TTL önbellek, işaretçi kümeleme, `requestAnimationFrame` ile gruplama, route bazlı lazy-load, LLM yalnız olay anında, async I/O.

## 10. UI/UX Yaklaşımı (Özet)
Önce karar, sonra gerekçe. Renk körü dostu durum göstergeleri, klavye erişimi, `aria-live` uyarıları, açık/koyu tema, azaltılmış hareket desteği, 360 px'den masaüstüne duyarlı yerleşim.

## 11. Token Dostu Yol Haritası
- AI'a verilen bağlam: `AGENTS.md` (kısa) + `CONTEXT.md` (≤ 15 satır) + aktif faz dosyası + ilgili dosyalar.
- Dosya ≤ 300 satır, fonksiyon ≤ 40 satır, oturum başına tek görev.
- LLM çağrılarında özetlenmiş JSON girdi, yapılandırılmış kısa çıktı, `max_tokens` sınırı, sabit sistem prompt (önbelleğe uygun).
- Hedef: tek öneri için LLM bağlamı ≤ 2.000 token.

## 12. Riskler ve Önlemler
| Risk | Olasılık | Etki | Önlem |
|---|---|---|---|
| Ajan mantığı karmaşık çıkar (F3-4) | Orta | Yüksek | Kural tabanlı fallback ile başla, LLM'i üstüne ekle |
| Demo günü internet/API arızası | Düşük | Yüksek | Tam simülasyon, ekran kaydı yedeği |
| Zaman yetersizliği | Orta | Orta | Faz 6 esnek, 1–2 güne indirilebilir |
| LLM maliyet/erişim | Düşük | Orta | Küçük açık kaynak model yedeği |
| Prompt injection | Orta | Orta | Allowlist, şema doğrulama, fallback |
| "Öğrenci projesi" görünümü | Orta | Düşük | Tasarım token'ları, Faz 6 cila |
| Kapsam kayması | Orta | Orta | Faz dışı iş yapılmaz, PR başına tek görev |

## 13. Teslim Edilecekler
Canlı dashboard · dinamik menzil ve doluluk modelleri · karşılaştırmalı gerekçeli ajan · açıklanabilirlik paneli · 3 senaryolu uçtan uca demo · proje raporu ve sunum.

## 14. Paket İçeriği
`README.md`, `ROADMAP.md`, `RULES.md`, `AGENTS.md` / `.cursorrules`, `docs/BRANCH_STRATEJISI.md`, `docs/CONTEXT.md`, `docs/ANTIGRAVITY_KULLANIM.md`, `.agents/rules/`, `.agent/workflows/`, `docs/phases/phase-0…6.md`, `templates/`, `.github/pull_request_template.md`.
