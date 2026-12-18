"""SQLite via the standard library. Every query is parameterised (no string-built SQL)."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from app.config import get_settings

SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS datasets (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    source       TEXT    NOT NULL CHECK (source IN ('sebi', 'nse')),
    is_sample    INTEGER NOT NULL CHECK (is_sample IN (0, 1)),
    as_of        TEXT    NOT NULL,              -- date of the official list (YYYY-MM-DD)
    loaded_at    TEXT    NOT NULL,              -- UTC ISO timestamp
    origin       TEXT    NOT NULL,              -- file name / URL it came from
    record_count INTEGER NOT NULL CHECK (record_count >= 0),
    active       INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_datasets_one_active ON datasets(source) WHERE active = 1;

CREATE TABLE IF NOT EXISTS sebi_intermediaries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id  INTEGER NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    reg_no      TEXT NOT NULL,
    name        TEXT NOT NULL,
    name_norm   TEXT NOT NULL,
    category    TEXT,
    status      TEXT,
    valid_until TEXT,
    email       TEXT,
    phone       TEXT,
    website     TEXT,
    UNIQUE (dataset_id, reg_no)
);
CREATE INDEX IF NOT EXISTS ix_sebi_name ON sebi_intermediaries(dataset_id, name_norm);

CREATE TABLE IF NOT EXISTS nse_securities (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id   INTEGER NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    symbol       TEXT NOT NULL,
    company_name TEXT NOT NULL,
    name_norm    TEXT NOT NULL,
    series       TEXT,
    isin         TEXT,
    listing_date TEXT,
    UNIQUE (dataset_id, symbol, series)
);
CREATE INDEX IF NOT EXISTS ix_nse_symbol ON nse_securities(dataset_id, symbol);
CREATE INDEX IF NOT EXISTS ix_nse_name ON nse_securities(dataset_id, name_norm);

-- Only written when the user explicitly opts in. Holds the verdict and public identifiers,
-- never the message text, the image, phone numbers, e-mails or IPs.
CREATE TABLE IF NOT EXISTS stored_checks (
    id                  TEXT PRIMARY KEY,           -- random UUID4
    deletion_token_hash TEXT NOT NULL,              -- SHA-256 of a random 256-bit token
    created_at          TEXT NOT NULL,
    expires_at          TEXT NOT NULL,
    verdict             TEXT NOT NULL CHECK (verdict IN ('records_match','warning_sign','cant_confirm')),
    result_json         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_checks_expiry ON stored_checks(expires_at);
"""


def _path() -> str:
    p = get_settings().database_path
    if p != ":memory:":
        Path(p).parent.mkdir(parents=True, exist_ok=True)
    return p


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(_path(), timeout=5, isolation_level=None)  # autocommit; explicit BEGIN
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


@contextmanager
def get_conn():
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()


@contextmanager
def transaction(conn: sqlite3.Connection):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
        conn.execute("COMMIT")
    except BaseException:
        conn.execute("ROLLBACK")
        raise


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(SCHEMA)
