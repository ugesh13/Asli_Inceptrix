import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import records, storage
from app.config import get_settings
from app.db import get_conn, init_db
from app.errors import install_error_handlers
from app.logging_conf import setup_logging
from app.middleware import AsliMiddleware
from app.routes import admin, check, meta

log = logging.getLogger("asli")


async def _retention_loop():
    while True:
        await asyncio.sleep(3600)
        try:
            with get_conn() as conn:
                n = storage.purge_expired(conn)
            log.info("retention_purge", extra={"purged": n})
        except Exception as e:  # keep the loop alive; log the type only
            log.error("retention_purge_failed", extra={"error_type": type(e).__name__})


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    init_db()
    with get_conn() as conn:
        storage.purge_expired(conn)
        # Dev convenience: seed the clearly-labelled SAMPLE lists if nothing is loaded yet.
        if not s.is_production:
            if records.active_dataset(conn, "sebi") is None:
                records.load_sebi_csv(conn, s.sebi_csv_path, s.sebi_as_of, s.sebi_is_sample)
            if records.active_dataset(conn, "nse") is None:
                records.load_nse_csv(conn, s.nse_csv_path, s.nse_as_of, s.nse_is_sample)
    task = asyncio.create_task(_retention_loop())
    yield
    task.cancel()


def create_app() -> FastAPI:
    s = get_settings()
    s.validate_for_startup()
    setup_logging(s.log_level)
    app = FastAPI(
        title="Asli API (early prototype)", version="0.1.0", lifespan=lifespan,
        debug=False,
        docs_url=None if s.is_production else "/docs",
        redoc_url=None, openapi_url=None if s.is_production else "/openapi.json",
    )
    install_error_handlers(app)
    app.add_middleware(CORSMiddleware, allow_origins=s.origins, allow_credentials=False,
                       allow_methods=["GET", "POST", "DELETE"],
                       allow_headers=["Content-Type", "X-Access-Token"],
                       expose_headers=["Retry-After", "X-Request-ID"], max_age=600)
    app.add_middleware(AsliMiddleware, settings=s)  # outermost: size cap + headers on every response
    app.include_router(meta.router)
    app.include_router(check.router)
    app.include_router(admin.router)

    dist_dir = (Path(__file__).resolve().parents[2] / "Asli_frontend_v0.2" / "asli-frontend" / "dist").resolve()
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

        def _page(name: str):
            # Each route has its own prerendered page; older builds only have index.html.
            async def serve():
                f = dist_dir / name
                return FileResponse(f if f.is_file() else dist_dir / "index.html")
            return serve

        for route, name in (("/", "index.html"), ("/saved", "saved.html"), ("/privacy", "privacy.html")):
            app.add_api_route(route, _page(name), methods=["GET"], include_in_schema=False)

        favicon = dist_dir / "favicon.svg"
        if favicon.is_file():
            @app.get("/favicon.svg", include_in_schema=False)
            async def _serve_favicon():
                return FileResponse(favicon)

    return app


app = create_app()
