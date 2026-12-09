---
trigger: glob
globs: frontend/src/**/*.{ts,tsx}
---
# UI/UX ve performans kuralları (frontend)
- Her ekran: yükleniyor / boş / hata / başarılı durumu.
- Durum yalnız renkle verilmez: renk + ikon + metin. WCAG AA, klavye erişimi.
- WebSocket delta mesajları; Zod ile şema doğrula; güncellemeleri `requestAnimationFrame` ile grupla.
- Route bazlı lazy-load; başlangıç JS ≤ 250 KB gzip.
- Önce öneri, gerekçe kademeli açılır. Türkçe, kısa, eylem odaklı metin.
