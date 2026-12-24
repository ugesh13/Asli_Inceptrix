"""The same cases run against this engine and against the Cloudflare Worker's copy of the rules.

- cases.json: inputs, with the expected verdict and reason codes written by hand.
- golden.json: the full output, word for word. asli-cf-worker/test/rules.test.mjs compares the
  Worker with the same file, so the two engines cannot drift apart unnoticed.

After a deliberate change to a rule or its wording: ASLI_UPDATE_GOLDEN=1 pytest tests/test_engine_cases.py,
then read the diff of golden.json before committing it.
"""
import csv
import json
import os
import sqlite3
from datetime import date
from pathlib import Path

import pytest

from app import records, storage
from app.config import Settings
from app.db import SCHEMA
from app.extract import extract_claims
from app.verdict import Ctx, decide

HERE = Path(__file__).parent / "engine"
SPEC = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
GOLDEN = HERE / "golden.json"
SEBI_COLS = ["reg_no", "name", "category", "status", "valid_until", "email", "phone", "website"]
NSE_COLS = {"symbol": "SYMBOL", "company_name": "NAME OF COMPANY", "series": "SERIES", "isin": "ISIN NUMBER",
            "listing_date": "DATE OF LISTING"}


def _csv(path: Path, header: list[str], rows: list[list[str]]) -> str:
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    return str(path)


def answer(case: dict, tmp: Path):
    data = SPEC["datasets"]
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    sebi, nse = data["sebi"][case["sebi"]], data["nse"][case["nse"]]
    if sebi:
        rows = [[r[c] for c in SEBI_COLS] for r in data["sebi_rows"]]
        records.load_sebi_csv(conn, _csv(tmp / "sebi.csv", SEBI_COLS, rows), sebi["as_of"], sebi["is_sample"])
    if nse:
        rows = [[r[c] for c in NSE_COLS] for r in data["nse_rows"]]
        records.load_nse_csv(conn, _csv(tmp / "nse.csv", list(NSE_COLS.values()), rows), nse["as_of"], nse["is_sample"])
    today = date.fromisoformat(case.get("today", SPEC["today"]))
    ctx = Ctx(conn, Settings(env="test", max_data_age_days=14), today=today)
    return conn, decide(ctx, extract_claims(case["text"], 4000))


def run_case(case: dict, tmp: Path) -> dict:
    return answer(case, tmp)[1].model_dump()


@pytest.mark.parametrize("case", SPEC["cases"], ids=lambda c: c["name"])
def test_expected_answer(case, tmp_path):
    out, want = run_case(case, tmp_path), case["expect"]
    assert [r["reason_code"] for r in out["results"]] == want["codes"]
    assert out["verdict"] == want["verdict"]
    assert len(out["contradictions"]) == want["contradictions"]
    if "says" in want:
        assert want["says"] in " ".join(f"{r['claimed']} {r['explanation']}" for r in out["results"])
    if "upi" in want:
        assert [u["signal"] for u in out["upi_signals"]] == want["upi"]
    if "not_checked" in want:
        assert len(out["not_checked"]) == want["not_checked"]
    assert (out["verdict_label"] == "Warning signs in the wording") == bool(out["wording"])
    if out["wording"]:
        assert "match" not in out["summary"]
    for key, field in (("label", "verdict_label"), ("summary", "summary")):
        assert out[field] == want.get(key, out[field])
    if "wording" in want:
        assert {w["kind"]: w["phrases"] for w in out["wording"]} == want["wording"]
    if "in_message" in want:  # what the result page marks in the message, claim by claim
        assert [r["in_message"] for r in out["results"]] == want["in_message"]
    for i, fields in want.get("on_record", {}).items():  # ...and what the register says instead
        assert fields.items() <= out["results"][int(i)]["evidence"]["record"].items()


def test_match_only_ever_comes_from_real_fresh_data(tmp_path):
    """The rule the product rests on, checked over every case."""
    for case in SPEC["cases"]:
        out = run_case(case, tmp_path)
        today = date.fromisoformat(case.get("today", SPEC["today"]))
        for r in out["results"]:
            if r["outcome"] == "match":
                ev = r["evidence"]
                assert not ev["is_sample_data"], case["name"]
                assert (today - date.fromisoformat(ev["dataset_as_of"])).days <= 14, case["name"]
            assert r["limits"], case["name"]


def test_golden_output(tmp_path):
    got = {c["name"]: run_case(c, tmp_path) for c in SPEC["cases"]}
    if os.environ.get("ASLI_UPDATE_GOLDEN"):
        GOLDEN.write_text(json.dumps(got, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    assert got == json.loads(GOLDEN.read_text(encoding="utf-8"))


@pytest.mark.parametrize("text, label, summary, worded", [
    ("Guaranteed returns, buy INFY", "Warning signs in the wording",
     "The share is real, but that doesn't make this offer safe.", True),
    ("buy INFY", "Records match", "1 record matches.", False),
])
def test_wording_leads_and_a_saved_check_remembers_it(text, label, summary, worded, tmp_path):
    conn, out = answer({"text": text, "sebi": "sample", "nse": "real"}, tmp_path)
    assert (out.verdict, out.verdict_label, out.summary) == ("records_match", label, summary)
    saved = storage.store_check(conn, out, 30)
    kept = storage.get_check(conn, saved["check_id"], saved["access_token"])["stored"]
    assert (kept["verdict"], kept["wording_warning"]) == ("records_match", worded)
    assert "guaranteed" not in str(kept).lower()
