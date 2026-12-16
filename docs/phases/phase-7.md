# Faz 7 — Etkileşimli Telemetri Grafikleri ve Simülasyon Kontrolü
Branch: `phase/7-telemetry-analytics` · Süre: 8 saat (Hafta 4) · Öncelik: Görselleştirme, Performans

## Bağlam
Ajan ve XAI paneli çalışıyor. Harici ağır grafik kütüphanesi eklemeden saf erişilebilir SVG ile fiziksel eğrilerin görselleştirilmesi ve canlı simülasyon akış kontrolü.

## Yapılacaklar
- Saf SVG **CC-CV Şarj Güç ve Süre Eğrisi (`%SoC vs kW & dk`)** (%80 tapering kırılma noktası işaretli)
- Saf SVG **Koridor Batarya SoC & Rakım/Eğim Profili Grafiği** (şarj duraklarındaki sıçramalarla)
- Simülasyon kontrol çubuğu (`Duraklat / Devam`, `1x / 2x / 5x Hız`, `Tek Adım`, `Seed Sıfırla`) ve backend kontrol uçları

## Bitti Sayılır
Grafikler erişilebilir (`aria-label` + özet metin); JS bütçesi ≤ 250 KB gzip korunur; hız kontrolleri senkron çalışır.

## Dokunulacak Klasörler
backend/app/api, frontend/src
