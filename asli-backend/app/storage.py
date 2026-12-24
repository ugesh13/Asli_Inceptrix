"""Opt-in storage of a check, with retention, access and deletion by a one-time token."""
import hashlib
import hmac
import json
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from app.db import transaction
from app.schemas import CheckResponse


def _minimise(resp: CheckResponse) -> dict:
    """Keep only verdict, outcomes and public identifiers. Drop contact details entirely."""
    keep = []
    for r in resp.results:
        claimed = "[contact details]" if r.claim_type == "contact_details" else r.claimed
        keep.append({"claim_type": r.claim_type, "claimed": claimed, "outcome": r.outcome,
                     "reason_code": r.reason_code})
    return {"verdict": resp.verdict, "results": keep, "extracted_by": resp.extracted_by,
            "wording_warning": bool(resp.wording)}  # only whether there was any: the phrases are the sender's words


def store_check(conn, resp: CheckResponse, retention_days: int) -> dict:
    cid, token = str(uuid.uuid4()), secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    exp = now + timedelta(days=retention_days)
    with transaction(conn):
        conn.execute("INSERT INTO stored_checks (id, deletion_token_hash, created_at, expires_at, verdict, "
                     "result_json) VALUES (?,?,?,?,?,?)",
                     (cid, hashlib.sha256(token.encode()).hexdigest(), now.isoformat(), exp.isoformat(),
                      resp.verdict, json.dumps(_minimise(resp))))
    return {"check_id": cid, "access_token": token, "expires_at": exp.isoformat(),
            "note": "Save this token: it is shown once and is the only way to see or delete this record."}


def _get_row(conn, cid: str, token: str):
    row = conn.execute("SELECT * FROM stored_checks WHERE id = ? AND expires_at > ?",
                       (cid, datetime.now(timezone.utc).isoformat())).fetchone()
    given = hashlib.sha256(token.encode()).hexdigest()
    # Same response for "no such id" and "wrong token", compared in constant time.
    if row is None or not hmac.compare_digest(row["deletion_token_hash"], given):
        return None
    return row


def get_check(conn, cid: str, token: str) -> dict | None:
    row = _get_row(conn, cid, token)
    if row is None:
        return None
    return {"check_id": row["id"], "created_at": row["created_at"], "expires_at": row["expires_at"],
            "stored": json.loads(row["result_json"])}


def delete_check(conn, cid: str, token: str) -> bool:
    if _get_row(conn, cid, token) is None:
        return False
    with transaction(conn):
        conn.execute("DELETE FROM stored_checks WHERE id = ?", (cid,))
    return True


def purge_expired(conn) -> int:
    with transaction(conn):
        cur = conn.execute("DELETE FROM stored_checks WHERE expires_at <= ?",
                           (datetime.now(timezone.utc).isoformat(),))
    return cur.rowcount
