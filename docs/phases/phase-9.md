# Faz 9 — Sağlamlaştırma, Uçtan Uca Testler ve Rehberli Demo
Branch: `phase/9-hardening-demo` · Süre: 8 saat (Hafta 4) · Öncelik: Kalite, Güvenlik, Sunum

## Bağlam
Tüm 9 alt sistem entegre. Son kullanıcı/jüri sunumu için tek tıkla çalışan 3 rehberli demo senaryosu, uçtan uca entegrasyon testleri ve `v1.0.0` sürümü.

## Yapılacaklar
- 3 Tek-Tık Rehberli Demo Senaryosu (1: Normal Seyir, 2: Bolu Dağı Kritik Batarya, 3: Hedef İstasyon Arızası & Anlık Replan)
- Uçtan uca entegrasyon testi (`simülasyon → model → rotalama → ajan → denetim → WS/API`)
- Edge-case, güvenlik (`pip-audit`, `npm audit`, CSP, rate-limit) ve erişilebilirlik son taraması
- `v1.0.0` etiketi ve `main` branch teslim birleştirmesi

## Bitti Sayılır
Demo %100 internetsiz çalışır; tüm E2E/birim testler ve denetimler yeşil; `v1.0.0` hazır.

## Dokunulacak Klasörler
backend/tests, frontend/src, docs/
