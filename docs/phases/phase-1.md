# Faz 1 — Simülatör
Branch: `phase/1-simulator` · Süre: 6 saat (Hafta 1) · Öncelik: Performans

## Bağlam (AI'a verilecek asgari bilgi)
Faz 0 şemaları hazır. Seed'li, tekrarlanabilir simülasyon.

## Yapılacaklar
- Araç hareketi + batarya tüketimi
- İstasyon doluluk/arıza mantığı
- Senaryo tetikleme fonksiyonları (API'siz)

## Bitti Sayılır
Aynı seed aynı çıktı; testler ≥%80; 50 istasyon CPU <%10.

## Dokunulacak Klasörler
backend/app/simulator, backend/tests

## Antigravity İpucu
Yeni konuşma aç, `docs/CONTEXT.md` ve bu dosyayı bağlam ver, tek görev iste. Büyük işte Planning modu; plan'ı onaylamadan uygulama başlatma. Bitince diff'i oku ve `make lint test` çalıştır.
