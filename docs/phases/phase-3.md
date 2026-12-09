# Faz 3 — Fiziksel Menzil, CC-CV Şarj Eğrisi ve Doluluk Modelleri
Branch: `phase/3-models` · Süre: 10 saat (Hafta 2) · Öncelik: Fiziksel Gerçekçilik, Performans

## Bağlam
Simülatör ve Dashboard hazır. Dinamik menzil, gerçekçi DC CC-CV şarj eğrisi (%80 sonrası tapering) ve saatlik doluluk/bekleme modelleri; TTL önbellekli ve güven skorlu (`confidence`).

## Yapılacaklar
- Menzil modeli v1 (hız, eğim/rejenerasyon) ve v2 (ortam sıcaklığı/hava + güvenli rezerv marjı)
- Gerçekçi DC CC-CV şarj eğrisi modeli (`%0–20` ön-koşullama, `%20–80` tepe güç, `%80–100` üstel tapering, enerji/süre/TL maliyet ve `%80`'de çıkış kazancı)
- Doluluk ve kuyruk bekleme tahmini (saat/hafta-sonu profili + anlık soket/kuyruk doğrusal regresyonu)
- TTL önbellek (`p95 < 50 ms`) ve `/api/models/range`, `/api/models/charging`, `/api/models/occupancy` uçları

## Bitti Sayılır
p95 < 50 ms; tüm çıktılarda `confidence` (`0.0–1.0`); CC-CV `%80+` tapering doğrulaması; sınır dışı girdiler reddedilir.

## Dokunulacak Klasörler
backend/app/models, backend/app/schemas, backend/app/api, backend/tests
