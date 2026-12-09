# Faz 3 — Modeller
Branch: `phase/3-models` · Süre: 8 saat (Hafta 2) · Öncelik: Performans

## Bağlam (AI'a verilecek asgari bilgi)
Menzil ve doluluk tahmini; girdi doğrulamalı, güven skorlu.

## Yapılacaklar
- Menzil v1 (hız, eğim), v2 (hava)
- Doluluk tahmini (saat/gün ortalaması + regresyon)
- TTL önbellek

## Bitti Sayılır
p95 <50ms; confidence alanı; sınır testleri.

## Dokunulacak Klasörler
backend/app/models

## Antigravity İpucu
Yeni konuşma aç, `docs/CONTEXT.md` ve bu dosyayı bağlam ver, tek görev iste. Büyük işte Planning modu; plan'ı onaylamadan uygulama başlatma. Bitince diff'i oku ve `make lint test` çalıştır.
