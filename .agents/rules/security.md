---
trigger: glob
globs: backend/**/*.py
---
# Güvenlik kuralları (backend ve ajan)
- Sır/anahtar kodda yok; `.env` commit edilmez, okunmaz ve çıktıya yazılmaz; LLM anahtarı yalnız backend'de.
- Girdileri Pydantic ile doğrula; sınır değerleri tanımla.
- CORS/WebSocket origin allowlist; `*` yasak; rate limit uygula.
- Kullanıcı metni araç parametresine doğrudan geçmez; ajan yalnız allowlist araçları çağırır.
- LLM çıktısı JSON şemasıyla doğrulanır; geçersizse kural tabanlı fallback.
- Tetikleme uçları yalnız `DEMO_MODE=true` iken aktif.
- Yeni bağımlılık eklemeden önce paketin gerçekten var olduğunu doğrula; lockfile güncelle.
