# Faz 8 — Karar Denetim Günlüğü (Audit Log) ve Sefer Raporu
Branch: `phase/8-audit-replay` · Süre: 6 saat (Hafta 4) · Öncelik: İzlenebilirlik, Güvenlik

## Bağlam
Tüm simülasyon, anomali ve ajan kararları çalışıyor. Akademik ve kurumsal izlenebilirlik için kalıcı olay kaydı ve rapor dışa aktarma.

## Yapılacaklar
- SQLite (stdlib `sqlite3`) tabanlı hafif karar ve anomali denetim deposu (`backend/app/core/audit.py`)
- `/api/audit/events` ve `/api/audit/export` (yapılandırılmış JSON ve Markdown sefer analiz raporu)
- Frontend'de Karar Geçmişi zaman çizelgesi ve "Sefer Raporunu İndir (.md / .json)" özelliği

## Bitti Sayılır
Olaylar zaman damgalı kaydedilir; loglarda sır/ham kullanıcı metni bulunmaz; rapor indirme doğrulandı.

## Dokunulacak Klasörler
backend/app/core, backend/app/api, frontend/src, backend/tests
