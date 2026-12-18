import re
import sqlite3

from fastapi import APIRouter, Depends, File, Form, Header, Request, UploadFile
from starlette.concurrency import run_in_threadpool

from app import storage, vision
from app.config import get_settings
from app.db import get_conn
from app.errors import ApiError
from app.extract import extract_claims
from app.images import sanitize_image
from app.ratelimit import rate_limit
from app.schemas import CheckResponse, CheckTextRequest
from app.verdict import Ctx, decide

router = APIRouter(prefix="/v1", tags=["check"])
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", re.IGNORECASE)


def _finish(resp: CheckResponse, conn: sqlite3.Connection, consent: bool) -> CheckResponse:
    if consent:
        resp.stored = storage.store_check(conn, resp, get_settings().retention_days)
    return resp


@router.post("/check", response_model=CheckResponse,
             dependencies=[Depends(rate_limit("check", "rate_check_per_min"))])
def check_text(body: CheckTextRequest):
    s = get_settings()
    if len(body.text) > s.max_text_chars:
        raise ApiError(413, message=f"Paste at most {s.max_text_chars} characters.")
    claims = extract_claims(body.text, s.max_text_chars)
    with get_conn() as conn:
        return _finish(decide(Ctx(conn, s), claims, "rules"), conn, body.store_with_consent)


@router.post("/check/image", response_model=CheckResponse,
             dependencies=[Depends(rate_limit("image", "rate_image_per_min"))])
async def check_image(file: UploadFile = File(...), store_with_consent: bool = Form(False)):
    s = get_settings()
    data = await file.read(s.max_image_bytes + 1)
    await file.close()
    if len(data) > s.max_image_bytes:
        raise ApiError(413, message=f"Images must be under {s.max_image_bytes // (1024 * 1024)} MB.")
    if not data:
        raise ApiError(400, message="The file is empty.")
    png = await run_in_threadpool(sanitize_image, data, s.max_image_pixels)
    del data
    claims = await run_in_threadpool(vision.read_screenshot, png)
    with get_conn() as conn:
        return _finish(decide(Ctx(conn, s), claims, "vision_model"), conn, store_with_consent)


def _valid_id(check_id: str) -> str:
    if not UUID_RE.match(check_id):
        raise ApiError(404)
    return check_id.lower()


@router.get("/checks/{check_id}", dependencies=[Depends(rate_limit("records", "rate_records_per_min"))])
def get_stored_check(check_id: str, x_access_token: str = Header(..., max_length=100)):
    with get_conn() as conn:
        row = storage.get_check(conn, _valid_id(check_id), x_access_token)
    if row is None:
        raise ApiError(404)
    return row


@router.delete("/checks/{check_id}", status_code=200,
               dependencies=[Depends(rate_limit("records", "rate_records_per_min"))])
def delete_stored_check(check_id: str, x_access_token: str = Header(..., max_length=100)):
    with get_conn() as conn:
        if not storage.delete_check(conn, _valid_id(check_id), x_access_token):
            raise ApiError(404)
    return {"deleted": True}
