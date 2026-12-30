"""Herkese açık yayın için gerçek istemci IP'si, genel istek sınırı ve oturum katmanı."""

import ipaddress

from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import HTTPConnection
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.sessions import SESSION_COOKIE, SessionManager, rotate_full_log
from app.core.rate_limit import SlidingWindowRateLimiter

GENERAL_LIMIT_PER_MIN = 240
MAX_BODY_BYTES = 64 * 1024
_SESSION_PATHS = (
    "/api/state",
    "/api/scenarios/",
    "/api/agent/",
    "/api/routing/",
    "/api/simulation/",
    "/api/telemetry/",
    "/api/audit/",
    "/api/demo/run",
)


def _client_key(raw: str) -> str | None:
    try:
        addr = ipaddress.ip_address(raw.strip())
    except ValueError:
        return None
    if addr.version == 6:
        # IPv6 kullanıcıları genellikle bütün bir /64 bloğuna sahiptir.
        return str(ipaddress.ip_network(f"{addr}/64", strict=False).network_address)
    return str(addr)


class ClientIpMiddleware:
    """Güvenilen proxy başlığındaki ziyaretçi IP'sini bağlantı adresi olarak kullanır."""

    def __init__(self, app: ASGIApp, header: str) -> None:
        self.app = app
        self.header = header

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] in ("http", "websocket"):
            key = _client_key(Headers(scope=scope).get(self.header, ""))
            if key is not None:
                scope = {**scope, "client": (key, 0)}
        await self.app(scope, receive, send)


def _cookie_header(token: str, secure: bool) -> str:
    carrier = Response()
    carrier.set_cookie(SESSION_COOKIE, token, httponly=True, samesite="lax", secure=secure)
    return carrier.headers["set-cookie"]


def _with_cookie(send: Send, cookie: str) -> Send:
    async def wrapped(message: Message) -> None:
        if message["type"] == "http.response.start":
            MutableHeaders(scope=message).append("set-cookie", cookie)
        await send(message)

    return wrapped


class SessionMiddleware:
    """Her ziyaretçiyi kendi simülasyon oturumuna bağlar."""

    def __init__(self, app: ASGIApp, manager: SessionManager, secure: bool) -> None:
        self.app = app
        self.manager = manager
        self.secure = secure
        self.limiter = SlidingWindowRateLimiter(max_requests=GENERAL_LIMIT_PER_MIN)

    def _reject(self, conn: HTTPConnection, ip: str) -> Response | None:
        if not self.limiter.allow(ip):
            return JSONResponse({"detail": "Çok fazla istek gönderildi."}, status_code=429)
        length = conn.headers.get("content-length", "0")
        if not (length.isascii() and length.isdigit()) or int(length) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "İstek gövdesi çok büyük."}, status_code=413)
        return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path: str = scope.get("path", "")
        is_page = scope["type"] == "http" and path in ("/", "/index.html")
        is_api = scope["type"] == "http" and path.startswith("/api/")
        if not (is_page or is_api) or path == "/api/health":
            await self.app(scope, receive, send)
            return

        conn = HTTPConnection(scope)
        ip = conn.client.host if conn.client else "unknown"
        rejected = self._reject(conn, ip) if is_api else None
        if rejected is not None:
            await rejected(scope, receive, send)
            return

        stateful = path.startswith(_SESSION_PATHS)
        if not (is_page or stateful):
            await self.app(scope, receive, send)
            return
        token = conn.cookies.get(SESSION_COOKIE, "")
        if not self.manager.is_valid(token):
            token = self.manager.issue()
            send = _with_cookie(send, _cookie_header(token, self.secure))
        if stateful:
            session = self.manager.resolve(token, ip)
            if session is None:
                busy = JSONResponse({"detail": "Sunucu şu an dolu."}, status_code=503)
                await busy(scope, receive, send)
                return
            if scope["method"] == "POST":
                rotate_full_log(session)
            conn.state.visitor = session
        await self.app(scope, receive, send)
