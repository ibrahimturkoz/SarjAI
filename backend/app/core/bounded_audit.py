"""Herkese açık yayında bellek kullanımını sınırlayan geçici denetim deposu."""

from app.core.audit import AuditLogStore

SESSION_AUDIT_LIMIT = 200


class BoundedAuditStore(AuditLogStore):
    """Kayıt sınırına ulaşınca yeni eklemeleri reddeden bellek içi denetim deposu."""

    def __init__(self, max_events: int = SESSION_AUDIT_LIMIT) -> None:
        super().__init__(":memory:")
        self._max_events = int(max_events)
        with self._lock:
            self._conn.execute(
                "CREATE TRIGGER trg_audit_limit BEFORE INSERT ON audit_events "  # noqa: S608
                f"WHEN (SELECT COUNT(*) FROM audit_events) >= {self._max_events} "
                "BEGIN SELECT RAISE(ABORT, 'Audit log limit reached'); END;"
            )
            self._conn.commit()

    def is_full(self) -> bool:
        """Kayıt sınırına ulaşılıp ulaşılmadığını döndürür."""
        _, total = self.list_events(limit=1)
        return total >= self._max_events
