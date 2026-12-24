from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app import records
from app.config import get_settings
from app.db import get_conn
from app.verdict import india_today

router = APIRouter(tags=["meta"])


def _ds_view(ds, max_age, url: str | None = None):
    if ds is None:
        return {"loaded": False, "kind": "stale", "record_count": 0, "url": url}
    is_stale = ds.age_days(india_today()) > max_age
    kind = "sample" if ds.is_sample else ("stale" if is_stale else "official")
    return {
        "loaded": True,
        "kind": kind,
        "as_of": ds.as_of,
        "is_sample_data": ds.is_sample,
        "records": ds.record_count,
        "record_count": ds.record_count,
        "stale": is_stale,
        "url": url,
    }


@router.api_route("/health", methods=["GET", "HEAD"])
def health():
    """Liveness + readiness. No versions, paths or config in the output."""
    s = get_settings()
    try:
        with get_conn() as conn:
            conn.execute("SELECT 1").fetchone()
            sebi, nse = records.active_dataset(conn, "sebi"), records.active_dataset(conn, "nse")
    except Exception:
        return JSONResponse({"status": "unavailable", "db": "error"}, status_code=503)
    return {"status": "ok", "db": "ok",
            "datasets": {"sebi": _ds_view(sebi, s.max_data_age_days, "https://www.sebi.gov.in"),
                         "nse": _ds_view(nse, s.max_data_age_days, "https://www.nseindia.com")}}


@router.get("/v1/sources")
def sources():
    s = get_settings()
    with get_conn() as conn:
        sebi, nse = records.active_dataset(conn, "sebi"), records.active_dataset(conn, "nse")
    return {
        "sebi": {"name": "SEBI register of intermediaries (investment advisers, research analysts, brokers)",
                 "official_site": "https://www.sebi.gov.in", **_ds_view(sebi, s.max_data_age_days, "https://www.sebi.gov.in")},
        "nse": {"name": "NSE list of listed equity securities (EQUITY_L.csv)",
                "official_site": "https://www.nseindia.com", **_ds_view(nse, s.max_data_age_days, "https://www.nseindia.com")},
        "max_age_days": s.max_data_age_days,
        "rules": "Fixed rules decide every result. A model, if enabled, only reads screenshots.",
        "image_reading": s.vision_enabled,
    }
