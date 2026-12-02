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

## Cursor İpucu
Bu dosyayı `@` ile ekleyip tek görev ver; Agent modunda küçük adımlarla ilerle, her adımda diff'i oku ve `make lint test` çalıştır.
