# Faz 6 — Açıklanabilirlik (XAI) ve Canlı Yeniden Planlama UI
Branch: `phase/6-explain-replan` · Süre: 10 saat (Hafta 3) · Öncelik: UI/UX, Etkileşim

## Bağlam
Faz 5 karar ajanı hazır. Dashboard üzerinde strateji seçimi, kademeli XAI düşünme paneli, alternatif karşılaştırma tablosu ve haritada eski/yeni rota çizimi.

## Yapılacaklar
- Strateji seçici (`En Hızlı` / `En Ekonomik` / `En Güvenli`)
- Kademeli açılan XAI paneli (Özet Karar → Alternatif Puan Tablosu → Düşünme Zinciri Adımları)
- Leaflet haritasında eski rota (kesikli uyarı) vs yeni önerilen rota ve seçili şarj durağı vurgusu
- Anomali tetiklendiğinde ≤ 5 sn içinde otomatik yeniden planlama ve `aria-live` uyarısı

## Bitti Sayılır
Anomali → yeni rota/öneri ≤ 5 sn; XAI paneli klavye erişimli; başlangıç JS ≤ 250 KB gzip.

## Dokunulacak Klasörler
backend/app/api, frontend/src
