# Faz 5 — Açıklanabilirlik ve Yeniden Planlama
Branch: `phase/5-explain-replan` · Süre: 10 saat (Hafta 3) · Öncelik: UI/UX

## Bağlam (AI'a verilecek asgari bilgi)
Ajan adımları UI'da gösterilir; anomali yeniden plan tetikler.

## Yapılacaklar
- Düşünme adımları paneli (kademeli açılır)
- Dinamik yeniden planlama
- Eski/yeni rota görselleştirme
- Uçtan uca test

## Bitti Sayılır
Anomali→öneri ≤5sn; klavye erişimi; E2E yeşil.

## Dokunulacak Klasörler
backend/app/agent, frontend/src/features

## Cursor İpucu
Bu dosyayı `@` ile ekleyip tek görev ver; Agent modunda küçük adımlarla ilerle, her adımda diff'i oku ve `make lint test` çalıştır.
