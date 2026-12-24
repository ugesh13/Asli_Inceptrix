"""Serves the built frontend, when there is one: pages, hashed assets, root files and the 404 page."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

PAGES = {"/": "index.html", "/saved": "saved.html", "/privacy": "privacy.html"}
ROOT_FILE_TYPES = {".svg", ".png", ".jpg", ".txt", ".xml"}


def _serve(file: Path):
    async def serve():
        return FileResponse(file)
    return serve


def mount_web(app: FastAPI, dist: Path) -> None:
    if not (dist / "index.html").is_file():
        return
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="frontend-assets")
    files = {route: dist / name for route, name in PAGES.items()}
    # Only known kinds of file: the build also holds _headers, which is Cloudflare config.
    files |= {f"/{f.name}": f for f in dist.iterdir() if f.is_file() and f.suffix in ROOT_FILE_TYPES}
    for route, file in files.items():
        app.add_api_route(route, _serve(file), methods=["GET", "HEAD"], include_in_schema=False)
    not_found = dist / "404.html"
    app.state.not_found_page = not_found if not_found.is_file() else None
