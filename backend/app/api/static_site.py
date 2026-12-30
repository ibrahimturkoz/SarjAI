"""Derlenmiş arayüzü API ile aynı adresten sunar."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.responses import Response
from starlette.types import Scope


class _ImmutableAssets(StaticFiles):
    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


def mount_static_site(application: FastAPI, static_dir: str) -> None:
    """Vite çıktısını bağlar; bilinmeyen API yolları 404 olarak kalır."""
    root = Path(static_dir).resolve()
    index = root / "index.html"
    if not index.is_file():
        msg = f"STATIC_DIR içinde index.html bulunamadı: {root}"
        raise RuntimeError(msg)

    async def serve_index() -> FileResponse:
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    async def serve_icon() -> FileResponse:
        return FileResponse(root / "favicon.svg", media_type="image/svg+xml")

    application.add_api_route("/", serve_index, methods=["GET", "HEAD"], include_in_schema=False)
    application.add_api_route(
        "/index.html", serve_index, methods=["GET", "HEAD"], include_in_schema=False
    )
    if (root / "favicon.svg").is_file():
        application.add_api_route("/favicon.svg", serve_icon, include_in_schema=False)
    application.mount("/assets", _ImmutableAssets(directory=root / "assets"), name="assets")
