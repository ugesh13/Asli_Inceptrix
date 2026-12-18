"""Load an official list (or the sample) into the database.

Usage:
  python -m scripts.load_data nse  path/to/EQUITY_L.csv  --as-of 2026-12-18
  python -m scripts.load_data sebi path/to/sebi_register.csv --as-of 2026-12-18
  add --sample if the file is NOT a complete official list.
"""
import argparse
import json

from app import records
from app.db import get_conn, init_db


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("source", choices=["sebi", "nse"])
    p.add_argument("path")
    p.add_argument("--as-of", required=True, help="date the official list was downloaded (YYYY-MM-DD)")
    p.add_argument("--sample", action="store_true")
    a = p.parse_args()
    init_db()
    with get_conn() as conn:
        fn = records.load_sebi_csv if a.source == "sebi" else records.load_nse_csv
        print(json.dumps(fn(conn, a.path, a.as_of, a.sample), indent=2))


if __name__ == "__main__":
    main()
