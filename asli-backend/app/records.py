"""Loading official lists into SQLite, and looking records up.

Loaders validate every row, cap field sizes, and swap the active dataset atomically, so a
bad file never replaces a good one. Older datasets are kept (last 3) for rollback.
"""
import csv
import io
import re
import sqlite3
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path

from app.db import transaction
from app.normalize import norm_name

REG_NO_RE = re.compile(r"^IN[A-Z]\d{9}$")
SYMBOL_RE = re.compile(r"^[A-Z0-9][A-Z0-9&\-]{0,19}$")
MAX_FILE_BYTES = 50 * 1024 * 1024
MAX_FIELD = 300
KEEP_DATASETS = 3


class LoadError(Exception):
    pass


@dataclass
class DatasetInfo:
    id: int
    source: str
    is_sample: bool
    as_of: str
    record_count: int

    def age_days(self, today: date | None = None) -> int:
        return ((today or date.today()) - date.fromisoformat(self.as_of)).days


def _cell(row: dict, *names: str) -> str:
    for n in names:
        for k, v in row.items():
            if k and k.strip().lower() == n:
                return (v or "").strip()[:MAX_FIELD]
    return ""


def _read_csv(path: str) -> list[dict]:
    p = Path(path)
    if not p.is_file():
        raise LoadError(f"file not found: {p.name}")
    if p.stat().st_size > MAX_FILE_BYTES:
        raise LoadError("file too large")
    text = p.read_bytes().decode("utf-8-sig", errors="replace")
    return list(csv.DictReader(io.StringIO(text)))


def _new_dataset(conn, source, is_sample, as_of, origin) -> int:
    date.fromisoformat(as_of)  # raises ValueError on a bad date
    cur = conn.execute(
        "INSERT INTO datasets (source, is_sample, as_of, loaded_at, origin, record_count, active) "
        "VALUES (?, ?, ?, ?, ?, 0, 0)",
        (source, int(is_sample), as_of, datetime.now(timezone.utc).isoformat(), origin))
    return cur.lastrowid


def _activate(conn, source, ds_id, count) -> None:
    if count == 0:
        raise LoadError("no valid rows; keeping the current dataset")
    conn.execute("UPDATE datasets SET record_count = ? WHERE id = ?", (count, ds_id))
    conn.execute("UPDATE datasets SET active = 0 WHERE source = ? AND active = 1", (source,))
    conn.execute("UPDATE datasets SET active = 1 WHERE id = ?", (ds_id,))
    old = conn.execute("SELECT id FROM datasets WHERE source = ? ORDER BY id DESC LIMIT -1 OFFSET ?",
                       (source, KEEP_DATASETS)).fetchall()
    for r in old:
        conn.execute("DELETE FROM datasets WHERE id = ?", (r["id"],))


def load_sebi_csv(conn: sqlite3.Connection, path: str, as_of: str, is_sample: bool) -> dict:
    """Columns (case-insensitive): reg_no, name, category, status, valid_until, email, phone, website."""
    rows, skipped, count = _read_csv(path), 0, 0
    with transaction(conn):
        ds = _new_dataset(conn, "sebi", is_sample, as_of, Path(path).name)
        for row in rows:
            reg = re.sub(r"[\s\-]", "", _cell(row, "reg_no", "registration no", "registration number")).upper()
            name = _cell(row, "name")
            if not REG_NO_RE.match(reg) or not name:
                skipped += 1
                continue
            try:
                conn.execute(
                    "INSERT INTO sebi_intermediaries (dataset_id, reg_no, name, name_norm, category, status,"
                    " valid_until, email, phone, website) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    (ds, reg, name, norm_name(name), _cell(row, "category"), _cell(row, "status").lower(),
                     _cell(row, "valid_until", "validity"), _cell(row, "email", "e-mail").lower(),
                     _cell(row, "phone", "telephone"), _cell(row, "website")))
                count += 1
            except sqlite3.IntegrityError:
                skipped += 1
        _activate(conn, "sebi", ds, count)
    return {"source": "sebi", "dataset_id": ds, "loaded": count, "skipped": skipped, "is_sample": is_sample}


def load_nse_csv(conn: sqlite3.Connection, path: str, as_of: str, is_sample: bool) -> dict:
    """NSE EQUITY_L.csv layout: SYMBOL, NAME OF COMPANY, SERIES, DATE OF LISTING, ..., ISIN NUMBER."""
    rows, skipped, count = _read_csv(path), 0, 0
    with transaction(conn):
        ds = _new_dataset(conn, "nse", is_sample, as_of, Path(path).name)
        for row in rows:
            sym = _cell(row, "symbol").upper()
            name = _cell(row, "name of company", "company_name", "name")
            if not SYMBOL_RE.match(sym) or not name:
                skipped += 1
                continue
            try:
                conn.execute(
                    "INSERT INTO nse_securities (dataset_id, symbol, company_name, name_norm, series, isin,"
                    " listing_date) VALUES (?,?,?,?,?,?,?)",
                    (ds, sym, name, norm_name(name), _cell(row, "series"),
                     _cell(row, "isin number", "isin"), _cell(row, "date of listing", "listing_date")))
                count += 1
            except sqlite3.IntegrityError:
                skipped += 1
        _activate(conn, "nse", ds, count)
    return {"source": "nse", "dataset_id": ds, "loaded": count, "skipped": skipped, "is_sample": is_sample}


def active_dataset(conn, source: str) -> DatasetInfo | None:
    r = conn.execute("SELECT id, source, is_sample, as_of, record_count FROM datasets "
                     "WHERE source = ? AND active = 1", (source,)).fetchone()
    return DatasetInfo(r["id"], r["source"], bool(r["is_sample"]), r["as_of"], r["record_count"]) if r else None


def sebi_by_reg_no(conn, ds: DatasetInfo, reg_no: str) -> dict | None:
    r = conn.execute("SELECT reg_no, name, category, status, valid_until, email, phone, website "
                     "FROM sebi_intermediaries WHERE dataset_id = ? AND reg_no = ?", (ds.id, reg_no)).fetchone()
    return dict(r) if r else None


def sebi_by_name(conn, ds: DatasetInfo, name: str, limit: int = 5) -> list[dict]:
    rows = conn.execute("SELECT reg_no, name, category, status FROM sebi_intermediaries "
                        "WHERE dataset_id = ? AND name_norm = ? LIMIT ?", (ds.id, norm_name(name), limit))
    return [dict(r) for r in rows]


def nse_by_symbol(conn, ds: DatasetInfo, symbol: str) -> dict | None:
    r = conn.execute("SELECT symbol, company_name, series, isin, listing_date FROM nse_securities "
                     "WHERE dataset_id = ? AND symbol = ? ORDER BY series = 'EQ' DESC LIMIT 1",
                     (ds.id, symbol)).fetchone()
    return dict(r) if r else None
