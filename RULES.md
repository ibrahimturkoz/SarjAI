# ŞarjAI Geliştirme Kuralları (Rules)

Kural seviyesi: **MUST** = zorunlu · **SHOULD** = güçlü öneri

## 1. Güvenlik
- MUST: API anahtarı, token ve şifre kodda/repoda tutulmaz; yalnızca `.env` (git'e eklenmez), `.env.example` şablon olarak girer.
- MUST: LLM anahtarı yalnızca backend'de durur, tarayıcıya asla gönderilmez.
- MUST: Tüm girdiler Pydantic (backend) ve Zod (frontend) ile doğrulanır; sınır değerleri tanımlıdır.
- MUST: WebSocket ve CORS için izin verilen origin listesi (allowlist) kullanılır; `*` yasak.
- MUST: Rate limit: senaryo tetikleme ve ajan uçlarında IP/oturum başına dakika limiti.
- MUST: **Prompt injection savunması**: kullanıcı metni araç parametresine doğrudan geçmez; ajan yalnızca allowlist'teki araçları çağırır; LLM çıktısı JSON şemasıyla doğrulanır, geçersizse fallback devreye girer.
- MUST: Tetikleme paneli yalnızca `DEMO_MODE=true` iken aktiftir.
- MUST: Güvenlik başlıkları: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`.
- MUST: Bağımlılıklar sabitlenir (lockfile); CI'da `pip-audit` + `npm audit`; commit öncesi `gitleaks`.
- MUST: Loglarda sır veya kişisel veri yok; konum verisi simülasyon verisidir.
- SHOULD: En az yetki ilkesi; hata mesajları iç detay sızdırmaz.

## 2. Hız / Performans
Bütçeler (aşılırsa PR kabul edilmez):
| Metrik | Hedef |
|---|---|
| Anomali → yeni öneri | ≤ 5 sn |
| WebSocket → ekran güncellemesi | ≤ 1 sn |
| API p95 | ≤ 200 ms |
| Model tahmini p95 | ≤ 50 ms (önbellekli) |
| Başlangıç JS (gzip) | ≤ 250 KB |
| LCP | ≤ 2,5 sn |
| Lighthouse Performans | ≥ 90 |

Kurallar:
- MUST: WebSocket'te **delta mesaj** gönderilir (yalnızca değişen alanlar), tam durum değil.
- MUST: LLM yalnızca **olay anında** çağrılır (anomali, yeniden planlama); her tick'te çağrılmaz.
- MUST: Model sonuçları TTL'li önbellekte tutulur.
- MUST: Harita işaretçileri kümelenir; güncellemeler `requestAnimationFrame` ile gruplanır.
- MUST: Frontend'de route bazlı lazy-load; ağır kütüphaneler ayrı chunk.
- SHOULD: Async I/O; bloklayan işlem yok; N+1 sorgu benzeri döngüler yok.

## 3. UI / Kullanıcı Deneyimi
- MUST: Her ekran 4 durumu tasarlar: yükleniyor, boş, hata, başarılı.
- MUST: Durum **yalnız renkle** anlatılmaz: renk + ikon + metin (müsait / dolu / arızalı).
- MUST: WCAG 2.2 AA kontrast; klavye ile tam gezinme; görünür odak halkası; `aria-live` ile kritik uyarılar.
- MUST: Önce karar, sonra gerekçe: ana öneri tek bakışta, "neden?" paneli kademeli açılır.
- MUST: Duyarlı tasarım (360 px → masaüstü); dokunma hedefi ≥ 44 px.
- MUST: Açık/koyu tema, `prefers-reduced-motion` desteği.
- SHOULD: Tasarım token'ları (renk, boşluk, tipografi) tek dosyada; tutarlı bileşen kütüphanesi (shadcn/ui + Tailwind).
- SHOULD: Metinler Türkçe, kısa, eylem odaklı ("Şarj istasyonuna yönlen").

## 4. Token Dostu Çalışma
- MUST: AI asistanına **tüm repo verilmez**. Her oturumda yalnızca `AGENTS.md` + `docs/CONTEXT.md` + ilgili `docs/phases/phase-N.md` + dokunulacak dosyalar verilir.
- MUST: Tek dosya ≤ 300 satır; tek fonksiyon ≤ 40 satır (küçük bağlam = az token).
- MUST: Bir PR / oturum = tek görev; faz dışına taşılmaz.
- MUST: Ajan terminal komutları onaylı çalışır; yıkıcı komut ve `git push --force` yasak.
- MUST: Ajan LLM isteklerinde sistem prompt sabit ve kısa; veri **özetlenmiş JSON** olarak gönderilir; çıktı yapılandırılmış ve `max_tokens` sınırlıdır.
- MUST: Önce kural tabanlı çözüm, LLM yalnızca gerekçe/karşılaştırma için.
- SHOULD: Aynı sistem prompt için prompt caching; tekrar eden sorgularda sonuç önbelleği.
- SHOULD: Faz sonunda `CONTEXT.md` güncellenir, eski ayrıntılar arşive taşınır.

## 5. Modern Şablon / Kod Standardı
- Backend: Python 3.12, FastAPI, Pydantic v2, ruff + mypy (strict), pytest.
- Frontend: React 18 + TypeScript (strict) + Vite + Tailwind + shadcn/ui, Vitest + Playwright.
- Mimari: katmanlı (`simulator/`, `models/`, `agent/`, `api/`); katmanlar arası bağımlılık tek yönlü.
- MUST: Tip ipuçları zorunlu; `any` yasak; ölü kod bırakılmaz.
- MUST: Yeni özellik = test; kapsam ≥ %80 (çekirdek mantık).
- SHOULD: `make dev`, `make test`, `make lint` komutları tek girişte.

## 6. Git Kuralları
- MUST: `main` korumalıdır; doğrudan push yok; PR + CI yeşil zorunlu.
- MUST: Commit biçimi **Conventional Commits**: `feat(agent): çoklu istasyon karşılaştırması`.
- MUST: Branch adı: `phase/N-ad` ve kısa ömürlü `feat/…`, `fix/…`.
- Ayrıntı: `docs/guides/BRANCH_STRATEJISI.md`
