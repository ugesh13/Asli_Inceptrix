"""Serving the built site: pages, the 404 page, root files, HEAD and cache headers."""
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import get_settings
from app.errors import install_error_handlers
from app.middleware import WEB_CSP, AsliMiddleware
from app.routes import meta
from app.web import mount_web

BROWSER = {"Accept": "text/html,application/xhtml+xml,*/*;q=0.8"}


@pytest.fixture
def web(tmp_path):
    for name in ("index", "saved", "privacy", "404"):
        (tmp_path / f"{name}.html").write_text(f"<h1>{name}</h1>")
    (tmp_path / "robots.txt").write_text("User-agent: *")
    (tmp_path / "og.jpg").write_bytes(b"\xff\xd8\xff")
    (tmp_path / "_headers").write_text("secret deploy config")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app-abc.js").write_text("1")
    app = FastAPI()
    install_error_handlers(app)
    app.add_middleware(AsliMiddleware, settings=get_settings())
    app.include_router(meta.router)
    mount_web(app, tmp_path)
    return TestClient(app)


@pytest.mark.parametrize("path, text", [("/", "index"), ("/saved", "saved"), ("/privacy", "privacy")])
def test_pages(web, path, text):
    r = web.get(path, headers=BROWSER)
    assert r.status_code == 200 and text in r.text and "script-src 'self'" in r.headers["content-security-policy"]
    head = web.head(path)
    assert head.status_code == 200 and head.text == ""


def test_browsers_get_the_404_page_and_programs_get_json(web):
    page = web.get("/no-such-page", headers=BROWSER)
    assert page.status_code == 404 and "<h1>404</h1>" in page.text and page.headers["content-type"].startswith("text/html")
    assert web.get("/no-such-page").json()["error"]["code"] == "not_found"
    api = web.get("/v1/no-such-thing", headers=BROWSER)
    assert api.status_code == 404 and api.json()["error"]["code"] == "not_found"


def test_root_files_are_served_but_deploy_config_is_not(web):
    assert web.get("/robots.txt").text == "User-agent: *"
    assert web.get("/og.jpg").headers["content-type"] == "image/jpeg"
    assert web.get("/_headers").status_code == 404
    assert web.get("/index.html").status_code == 404


def test_only_real_assets_are_cached(web):
    assert "immutable" in web.get("/assets/app-abc.js").headers["cache-control"]
    assert web.get("/assets/gone.js").headers["cache-control"] == "no-store"


def test_pages_have_the_same_policy_as_on_cloudflare():
    headers = Path(__file__).parents[2] / "Asli_frontend_v0.2" / "asli-frontend" / "public" / "_headers"
    assert f"  Content-Security-Policy: {WEB_CSP[1].decode()}\n" in headers.read_text(encoding="utf-8")


def test_health_answers_head(client):
    r = client.head("/health")
    assert r.status_code == 200 and r.text == ""
