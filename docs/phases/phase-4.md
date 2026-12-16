# Faz 4 — Çok Kriterli Koridor Grafı ve Şarj Rotalama Motoru
Branch: `phase/4-routing-engine` · Süre: 10 saat (Hafta 2) · Öncelik: Algoritma, Performans

## Bağlam
Faz 3 fiziksel menzil, CC-CV şarj eğrisi ve doluluk modelleri hazır. İstanbul–Ankara koridorunda çok kriterli şarj durağı ve hedef çıkış SoC optimizasyonu.

## Yapılacaklar
- Koridor segment grafı (mesafe, Bolu Dağı tırmanışı dahil eğim profili, istasyon sapma mesafeleri)
- 3 optimizasyon stratejisi: `fastest` (En Hızlı), `economical` (En Ekonomik), `safe` (En Güvenli Batarya)
- Dinamik çıkış SoC seçimi (ör. `fastest` için ~%80 CC-CV eşiği, `safe` için yüksek tampon)
- `/api/routing/plan` ucu ve kapsamlı koridor birim testleri

## Bitti Sayılır
3 strateji tutarlı ve ayrışan planlar üretir; hiçbir segmentte SoC <%5 altına düşmez; planlama p95 < 30 ms.

## Dokunulacak Klasörler
backend/app/routing, backend/app/schemas, backend/app/api, backend/tests
