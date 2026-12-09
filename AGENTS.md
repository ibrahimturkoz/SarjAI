# AGENTS.md — ŞarjAI (Antigravity/AI ajan kuralları, kısa tutuldu)

Proje: EV rota + şarj asistanı, simüle veri, FastAPI + React/TS. Demo internetsiz çalışır.

## Her görevde
1. Önce `docs/CONTEXT.md` ve aktif `docs/phases/phase-N.md` dosyasını oku. Tüm repoyu tarama.
2. Yalnızca aktif fazın kapsamında çalış. Tek görev, küçük diff.
3. Dosya ≤ 300 satır, fonksiyon ≤ 40 satır, tip zorunlu, `any` yok.
4. Test yaz, `make lint test` çalıştır.

## Asla
- Sır/anahtar yazma; `.env` commit etme.
- Kullanıcı metnini doğrudan araç parametresine veya SQL/komuta geçirme.
- `CORS *` veya doğrulamasız WebSocket mesajı.
- Her tick'te LLM çağırma (yalnız olay anında).

## Her zaman
- Girdi doğrula (Pydantic/Zod), LLM çıktısını şemayla doğrula, hata → kural tabanlı fallback.
- UI: yükleniyor/boş/hata durumları, renk + ikon + metin, klavye erişimi.
- Performans bütçeleri: bkz. `RULES.md` §2.
- Commit: Conventional Commits. Bitirince `docs/CONTEXT.md` güncelle (≤ 15 satır).

## Ajan çalışma biçimi
- Büyük görevde önce plan çıkar ve onay bekle; terminalde yıkıcı komut (rm -rf, git push --force, git reset --hard) çalıştırma.
- Ayrıntılı kurallar: `.agents/rules/`, tekrarlayan işler: `.agent/workflows/`.
