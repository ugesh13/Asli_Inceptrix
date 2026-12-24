"""Write the lists this database holds to asli-cf-worker/data.json, which the Cloudflare site is built with.

Usage (after scripts.fetch_nse and scripts.load_data):
  python -m scripts.export_worker
  python -m scripts.export_worker --out some/other/file.json

The site stops saying "Records match" for shares 14 days after the NSE list's date, so repeat
fetch, load, export and deploy at least that often. data.json is git-ignored.
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

from app import records
from app.config import BACKEND_ROOT, get_settings
from app.db import get_conn, init_db

DEFAULT_OUT = BACKEND_ROOT.parent / "asli-cf-worker" / "data.json"


def build(conn) -> dict:
    sebi, nse = records.active_dataset(conn, "sebi"), records.active_dataset(conn, "nse")
    if sebi is None or nse is None:
        raise records.LoadError("load both lists first (python -m scripts.load_data --help)")
    rows = conn.execute("SELECT reg_no, name, category, status, valid_until, email, phone, website "
                        "FROM sebi_intermediaries WHERE dataset_id = ? ORDER BY rowid", (sebi.id,)).fetchall()
    shares: dict[str, list[str]] = {}
    # Same choice as records.nse_by_symbol: when a symbol has several series, EQ wins.
    for r in conn.execute("SELECT symbol, company_name, series, isin, listing_date FROM nse_securities "
                          "WHERE dataset_id = ? ORDER BY symbol, series = 'EQ' DESC", (nse.id,)):
        shares.setdefault(r["symbol"], [r["company_name"], r["series"], r["isin"], r["listing_date"]])
    return {"nse_as_of": nse.as_of, "nse_is_sample": nse.is_sample, "nse": shares,
            "sebi_as_of": sebi.as_of, "sebi_is_sample": sebi.is_sample,
            "sebi": [{col: r[col] or "" for col in r.keys()} for r in rows]}


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", type=Path, default=DEFAULT_OUT)
    out = p.parse_args().out
    init_db()
    with get_conn() as conn:
        try:
            data = build(conn)
        except records.LoadError as e:
            sys.exit(f"Nothing written: {e}")
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    max_age = get_settings().max_data_age_days
    for name, count in (("sebi", len(data["sebi"])), ("nse", len(data["nse"]))):
        age = (date.today() - date.fromisoformat(data[f"{name}_as_of"])).days
        kind = "SAMPLE" if data[f"{name}_is_sample"] else "official"
        print(f"{name}: {count} rows, {kind}, dated {data[f'{name}_as_of']}"
              + (f"  <- {age} days old: refresh it, the site can't confirm anything from it" if age > max_age and kind != "SAMPLE" else ""))
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
