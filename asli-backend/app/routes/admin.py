"""Admin: reload datasets from server-side configured paths, purge expired checks.

There are no user accounts, so there is no login. Admin is a single operator key, sent as
X-Admin-Key, stored only as a SHA-256 hash in the environment. If no hash is set the routes
answer 404. Requests are rate-limited BEFORE the key is checked, so guessing is slow.
"""
import hashlib
import hmac

from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel, ConfigDict
from typing import Literal

from app import records, storage
from app.config import get_settings
from app.db import get_conn
from app.errors import ApiError
from app.ratelimit import rate_limit

router = APIRouter(prefix="/v1/admin", tags=["admin"], include_in_schema=False,
                   dependencies=[Depends(rate_limit("admin", "rate_admin_per_min"))])


def require_admin(x_admin_key: str | None = Header(default=None, max_length=200)) -> None:
    expected = get_settings().admin_api_key_sha256
    if not expected:
        raise ApiError(404)
    if not x_admin_key:
        raise ApiError(401, headers={"WWW-Authenticate": "X-Admin-Key"})
    if not hmac.compare_digest(hashlib.sha256(x_admin_key.encode()).hexdigest(), expected):
        raise ApiError(403)


class ReloadRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal["sebi", "nse"]


@router.post("/datasets/reload", dependencies=[Depends(require_admin)])
def reload_dataset(body: ReloadRequest):
    s = get_settings()
    with get_conn() as conn:
        try:
            if body.source == "sebi":
                return records.load_sebi_csv(conn, s.sebi_csv_path, s.sebi_as_of, s.sebi_is_sample)
            return records.load_nse_csv(conn, s.nse_csv_path, s.nse_as_of, s.nse_is_sample)
        except (records.LoadError, ValueError) as e:
            raise ApiError(400, "load_failed", f"Load failed, current data kept: {type(e).__name__}")


@router.post("/purge-expired", dependencies=[Depends(require_admin)])
def purge():
    with get_conn() as conn:
        return {"purged": storage.purge_expired(conn)}
