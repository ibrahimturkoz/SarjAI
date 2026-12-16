# Faz 5 — AI Karar Ajanı ve Çoklu İstasyon Puanlama Çekirdeği
Branch: `phase/5-agent-core` · Süre: 12 saat (Hafta 3) · Öncelik: Güvenlik, Token Dostu Mimari

## Bağlam
Faz 3 modeller ve Faz 4 rotalama motoru hazır. Önce deterministik kural tabanlı puanlama ajanı, üzerine olay anında devreye giren allowlist korumalı LLM gerekçe katmanı.

## Yapılacaklar
- Kural tabanlı çoklu istasyon puanlama matrisi (yol + kuyruk + CC-CV şarj + TL maliyet + güvenlik skoru)
- Yapılandırılmış düşünme adımları (`ReasoningStep`) üreticisi (≥ 3 alternatif karşılaştırması)
- Olay tabanlı LLM tool-calling adaptörü (allowlist araçlar, ≤ 2.000 token bağlam, JSON şema doğrulama, hata anında otomatik kural tabanlı fallback)
- `/api/agent/recommend` ucu ve prompt-injection / fallback birim testleri

## Bitti Sayılır
LLM kapalıyken %100 çalışır; ≥ 3 alternatif puanlar; allowlist ve şema doğrulama testleri yeşil.

## Dokunulacak Klasörler
backend/app/agent, backend/app/schemas, backend/app/api, backend/tests
