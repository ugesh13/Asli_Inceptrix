"""Pure-ASGI middleware: request id, access log (no PII), security headers, body-size cap."""
import json
import logging
import time
import uuid

from app.logging_conf import hash_ip

log = logging.getLogger("asli.access")

BASE_SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
    (b"cross-origin-resource-policy", b"same-site"),
]
API_CSP = (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'")
DOCS_CSP = (
    b"content-security-policy",
    b"default-src 'none'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; "
    b"style-src https://cdn.jsdelivr.net 'unsafe-inline'; img-src data: https://fastapi.tiangolo.com; "
    b"connect-src 'self'; frame-ancestors 'none'",
)
WEB_CSP = (
    b"content-security-policy",
    b"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    b"img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; "
    b"object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
)
SECURITY_HEADERS = BASE_SECURITY_HEADERS + [API_CSP, (b"cache-control", b"no-store")]


def _is_api_path(path: str) -> bool:
    return path == "/health" or path == "/docs" or path == "/openapi.json" or path.startswith("/v1/")


def client_ip(scope, trust_proxy: bool) -> str:
    if trust_proxy:
        for k, v in scope.get("headers", []):
            if k == b"x-forwarded-for":
                # Rightmost entry = the address our single trusted proxy saw.
                return v.decode("latin-1").split(",")[-1].strip() or "unknown"
    c = scope.get("client")
    return c[0] if c else "unknown"


class AsliMiddleware:
    def __init__(self, app, settings):
        self.app, self.s = app, settings

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        rid = uuid.uuid4().hex[:16]
        scope.setdefault("state", {})["request_id"] = rid
        path = scope.get("path", "")
        limit = self.s.max_image_bytes + 64 * 1024 if path.startswith("/v1/check/image") \
            else self.s.max_json_body_bytes
        start, status_holder = time.perf_counter(), {"status": 500}

        headers = dict(scope.get("headers", []))
        raw_origin = headers.get(b"origin", b"").decode("latin-1").strip()
        allowed_origin = raw_origin if raw_origin in self.s.origins else None
        cl = headers.get(b"content-length")
        if cl is not None:
            try:
                too_big = int(cl) > limit
            except ValueError:
                too_big = True
            if too_big:
                return await self._reject(send, rid, 413, "payload_too_large", "The request is too large.", allowed_origin)

        received = 0

        async def limited_receive():
            nonlocal received
            msg = await receive()
            if msg["type"] == "http.request":
                received += len(msg.get("body", b""))
                if received > limit:
                    raise _BodyTooLarge()
            return msg

        hsts = self.s.is_production
        started = {"v": False}

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                status_holder["status"] = message["status"]
                started["v"] = True
                hdrs = [(k, v) for k, v in message.get("headers", []) if k.lower() != b"server"]
                if not self.s.is_production and path in {"/docs", "/openapi.json"}:
                    hdrs += BASE_SECURITY_HEADERS + [DOCS_CSP, (b"cache-control", b"no-store")]
                elif _is_api_path(path):
                    hdrs += SECURITY_HEADERS
                else:
                    cache = b"no-cache"
                    if path.startswith("/assets/"):
                        # Names carry a content hash, so a real file never changes. A miss must not be
                        # remembered: it can happen for a moment during a deploy.
                        cache = b"public, max-age=31536000, immutable" if message["status"] in (200, 206, 304) else b"no-store"
                    hdrs += BASE_SECURITY_HEADERS + [WEB_CSP, (b"cache-control", cache)]
                hdrs.append((b"x-request-id", rid.encode()))
                if hsts:
                    hdrs.append((b"strict-transport-security", b"max-age=31536000; includeSubDomains"))
                message["headers"] = hdrs
            await send(message)

        try:
            await self.app(scope, limited_receive, send_wrapper)
        except _BodyTooLarge:
            status_holder["status"] = 413
            if not started["v"]:
                await self._reject(send, rid, 413, "payload_too_large", "The request is too large.", allowed_origin)
        except Exception as exc:  # last line of defence: generic 500, no stack trace to the client
            status_holder["status"] = 500
            log.error("unhandled_error", extra={"request_id": rid, "error_type": type(exc).__name__})
            if not started["v"]:
                await self._reject(send, rid, 500, "internal_error", "Something went wrong on our side.", allowed_origin)
        finally:
            log.info("request", extra={
                "request_id": rid, "method": scope.get("method"),
                "path": "/v1/checks/{id}" if path.startswith("/v1/checks/") else path[:200],
                "status": status_holder["status"],
                "duration_ms": round((time.perf_counter() - start) * 1000, 1),
                "client": hash_ip(client_ip(scope, self.s.trust_proxy_headers), self.s.log_ip_salt)})

    async def _reject(self, send, rid, status, code, message, origin: str | None = None):
        body = json.dumps({"error": {"status": status, "code": code, "message": message,
                                     "request_id": rid}}).encode()
        hdrs = [(b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
                (b"x-request-id", rid.encode())] + SECURITY_HEADERS
        if origin:
            hdrs += [(b"access-control-allow-origin", origin.encode("latin-1")),
                     (b"vary", b"Origin")]
        await send({"type": "http.response.start", "status": status, "headers": hdrs})
        await send({"type": "http.response.body", "body": body})


class _BodyTooLarge(BaseException):  # BaseException so framework code can't swallow it
    pass
