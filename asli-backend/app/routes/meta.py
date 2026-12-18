from datetime import date

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app import records
from app.config import get_settings
from app.db import get_conn

router = APIRouter(tags=["meta"])


def _ds_view(ds, max_age):
    if ds is None:
        return {"loaded": False}
    return {"loaded": True, "as_of": ds.as_of, "is_sample_data": ds.is_sample,
            "records": ds.record_count, "stale": ds.age_days(date.today()) > max_age}


@router.get("/health")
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
            "datasets": {"sebi": _ds_view(sebi, s.max_data_age_days), "nse": _ds_view(nse, s.max_data_age_days)}}


@router.get("/v1/sources")
def sources():
    s = get_settings()
    with get_conn() as conn:
        sebi, nse = records.active_dataset(conn, "sebi"), records.active_dataset(conn, "nse")
    return {
        "sebi": {"name": "SEBI register of intermediaries (investment advisers, research analysts, brokers)",
                 "official_site": "https://www.sebi.gov.in", **_ds_view(sebi, s.max_data_age_days)},
        "nse": {"name": "NSE list of listed equity securities (EQUITY_L.csv)",
                "official_site": "https://www.nseindia.com", **_ds_view(nse, s.max_data_age_days)},
        "rules": "Fixed rules decide every result. A model, if enabled, only reads screenshots.",
    }
