"""Ziyaretçi başına izole simülasyon ve denetim oturumları."""

import hashlib
import hmac
import secrets
import sqlite3
import time
from collections import OrderedDict
from dataclasses import dataclass

from starlette.requests import HTTPConnection

from app.api.hub import LiveSimulationHub
from app.core.audit import AuditLogStore
from app.core.bounded_audit import BoundedAuditStore
from app.core.config import Settings

SESSION_COOKIE = "sarjai_session"
IDLE_TTL_SECONDS = 1800.0
MAX_SESSIONS_PER_IP = 8
MAX_WS_PER_SESSION = 4


@dataclass
class VisitorSession:
    """Tek bir ziyaretçiye ait simülasyon durumu."""

    hub: LiveSimulationHub
    store: BoundedAuditStore
    owner_ip: str
    last_seen: float


class SessionManager:
    """İmzalı çerezlerle eşlenen, sayısı ve ömrü sınırlı oturum deposu."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._key = secrets.token_bytes(32)
        self._sessions: OrderedDict[str, VisitorSession] = OrderedDict()

    def __len__(self) -> int:
        return len(self._sessions)

    @property
    def client_count(self) -> int:
        """Tüm oturumlardaki açık WebSocket sayısı."""
        return sum(s.hub.client_count for s in self._sessions.values())

    def _sign(self, nonce: str) -> str:
        return hmac.new(self._key, nonce.encode(), hashlib.sha256).hexdigest()[:32]

    def issue(self) -> str:
        """Bu sunucunun ürettiği doğrulanabilir yeni bir oturum kimliği döndürür."""
        nonce = secrets.token_hex(16)
        return f"{nonce}{self._sign(nonce)}"

    def is_valid(self, token: str | None) -> bool:
        """Çerez değerinin bu sunucu tarafından imzalandığını doğrular."""
        if token is None or len(token) != 64 or not token.isascii():
            return False
        return hmac.compare_digest(token[32:], self._sign(token[:32]))

    def _drop(self, token: str) -> None:
        self._sessions.pop(token).store.close()

    def _make_room(self, owner_ip: str, now: float) -> bool:
        idle = [t for t, s in self._sessions.items() if s.hub.client_count == 0]
        for token in [t for t in idle if now - self._sessions[t].last_seen > IDLE_TTL_SECONDS]:
            self._drop(token)
            idle.remove(token)
        owned = [t for t, s in self._sessions.items() if s.owner_ip == owner_ip]
        if len(owned) >= MAX_SESSIONS_PER_IP:
            idle = [t for t in idle if t in owned]
        elif len(self._sessions) < self._settings.max_sessions:
            return True
        if not idle:
            return False
        self._drop(idle[0])
        return True

    def resolve(self, token: str, owner_ip: str, now: float | None = None) -> VisitorSession | None:
        """Oturumu getirir veya oluşturur; kapasite doluysa None döndürür."""
        current = time.monotonic() if now is None else now
        session = self._sessions.get(token)
        if session is None:
            if not self._make_room(owner_ip, current):
                return None
            session = VisitorSession(
                LiveSimulationHub(self._settings), BoundedAuditStore(), owner_ip, current
            )
            self._sessions[token] = session
        session.last_seen = current
        self._sessions.move_to_end(token)
        return session

    def touch(self, session: VisitorSession) -> None:
        """Bağlantı kapandığında boşta kalma süresini baştan başlatır."""
        session.last_seen = time.monotonic()


def rotate_full_log(session: VisitorSession) -> None:
    """Dolan geçici oturum günlüğünü yenisiyle değiştirir."""
    try:
        full = session.store.is_full()
    except sqlite3.Error:
        return
    if full:
        session.store.close()
        session.store = BoundedAuditStore()


def session_hub(conn: HTTPConnection) -> LiveSimulationHub:
    """İsteğe ait simülasyonu, oturum yoksa ortak simülasyonu döndürür."""
    session: VisitorSession | None = getattr(conn.state, "visitor", None)
    hub: LiveSimulationHub = session.hub if session else conn.app.state.hub
    return hub


def session_store(conn: HTTPConnection) -> AuditLogStore:
    """İsteğe ait denetim deposunu, oturum yoksa ortak depoyu döndürür."""
    session: VisitorSession | None = getattr(conn.state, "visitor", None)
    store: AuditLogStore = session.store if session else conn.app.state.audit_store
    return store
