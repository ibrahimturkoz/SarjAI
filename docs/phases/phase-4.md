# Faz 4 — Ajan Çekirdeği
Branch: `phase/4-agent-core` · Süre: 16 saat (Gün 14-16) · Öncelik: Güvenlik, Token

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
