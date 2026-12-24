"""One error shape for every failure. Never leaks stack traces, SQL or input back to the caller."""
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("asli.errors")

DEFAULT_MESSAGES = {
    400: ("bad_request", "The request was not valid."),
    401: ("unauthorized", "Missing or wrong credentials."),
    403: ("forbidden", "You are not allowed to do that."),
    404: ("not_found", "Nothing here."),
    405: ("method_not_allowed", "That method is not allowed here."),
    413: ("payload_too_large", "The request is too large."),
    415: ("unsupported_media_type", "That file type is not supported."),
    422: ("unprocessable", "We could not read anything to check."),
    429: ("rate_limited", "Too many requests. Please wait and try again."),
    500: ("internal_error", "Something went wrong on our side."),
    503: ("unavailable", "This part of the service is not available right now."),
}


class ApiError(Exception):
    def __init__(self, status: int, code: str | None = None, message: str | None = None,
                 headers: dict[str, str] | None = None):
        d_code, d_msg = DEFAULT_MESSAGES.get(status, ("error", "Error."))
        self.status, self.code, self.message = status, code or d_code, message or d_msg
        self.headers = headers or {}


def error_body(request: Request, status: int, code: str, message: str, details=None) -> dict:
    body = {"error": {"status": status, "code": code, "message": message,
                      "request_id": getattr(request.state, "request_id", None)}}
    if details:
        body["error"]["details"] = details
    return body


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api(request: Request, exc: ApiError):
        return JSONResponse(error_body(request, exc.status, exc.code, exc.message),
                            status_code=exc.status, headers=exc.headers)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        page = getattr(request.app.state, "not_found_page", None)
        wants_page = "text/html" in request.headers.get("accept", "") and not request.url.path.startswith("/v1/")
        if exc.status_code == 404 and page and wants_page:
            return FileResponse(page, status_code=404)
        code, msg = DEFAULT_MESSAGES.get(exc.status_code, ("error", "Error."))
        return JSONResponse(error_body(request, exc.status_code, code, msg),
                            status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError):
        # Report WHICH field failed and why, never the submitted value.
        details = [{"field": ".".join(str(p) for p in e.get("loc", [])[1:]) or "body",
                    "problem": e.get("type", "invalid")} for e in exc.errors()][:10]
        return JSONResponse(error_body(request, 400, "bad_request", "The request was not valid.", details),
                            status_code=400)

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        log.error("unhandled_error", extra={"request_id": getattr(request.state, "request_id", None),
                                            "error_type": type(exc).__name__})
        code, msg = DEFAULT_MESSAGES[500]
        return JSONResponse(error_body(request, 500, code, msg), status_code=500)
