# Faz 4 — Ajan Çekirdeği
Branch: `phase/4-agent-core` · Süre: 12 saat (Hafta 2–3) · Öncelik: Güvenlik, Token

## Bağlam (AI'a verilecek asgari bilgi)
Önce kural tabanlı ajan, sonra LLM tool-calling.

## Yapılacaklar
- Araç allowlist + şema doğrulama
- Senaryo karşılaştırma (yol+bekleme+şarj)
- Gerekçeli öneri (JSON çıktı, max_tokens sınırlı)
- LLM kapalıyken fallback

## Bitti Sayılır
≥2 alternatif + gerekçe; bağlam ≤2000 token; injection testleri.

## Dokunulacak Klasörler
backend/app/agent

## Antigravity İpucu
Yeni konuşma aç, `docs/CONTEXT.md` ve bu dosyayı bağlam ver, tek görev iste. Büyük işte Planning modu; plan'ı onaylamadan uygulama başlatma. Bitince diff'i oku ve `make lint test` çalıştır.
