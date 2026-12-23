"""Rules, tested directly against a real SQLite database (no mocks of the code under test)."""
import sqlite3
from datetime import date, timedelta

import pytest

from app import records
from app.config import Settings
from app.db import SCHEMA
from app.schemas import Claims
from app.verdict import Ctx, decide

SEBI = "data/sample/sebi_register_SAMPLE.csv"
NSE = "data/sample/nse_equity_SAMPLE.csv"


def make_conn(is_sample=True, as_of=None):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    as_of = as_of or date.today().isoformat()
    records.load_sebi_csv(conn, SEBI, as_of, is_sample)
    records.load_nse_csv(conn, NSE, as_of, is_sample)
    return conn


def run(claims, env="test", **kw):
    return decide(Ctx(make_conn(**kw), Settings(env=env, max_data_age_days=14)), claims)


def codes(resp):
    return [r.reason_code for r in resp.results]


def test_registered_name_matches_and_listed_share():
    r_sample = run(Claims(sebi_reg_nos=["INA990000101"], adviser_names=["Asha Rao Advisory"],
                          shares=[{"symbol": "SMPLTECH", "exchange": "NSE"}]), is_sample=True)
    assert r_sample.verdict == "cant_confirm"
    assert codes(r_sample) == ["SAMPLE_DATA_ONLY", "SAMPLE_DATA_ONLY"]
    assert r_sample.data_notice and "SAMPLE" in r_sample.data_notice

    r = run(Claims(sebi_reg_nos=["INA990000101"], adviser_names=["Asha Rao Advisory"],
                   shares=[{"symbol": "SMPLTECH", "exchange": "NSE"}]), is_sample=False)
    assert r.verdict == "records_match"
    assert codes(r) == ["REGISTERED_NAME_MATCHES", "LISTED_ON_NSE"]
    assert "not a safety guarantee" in r.disclaimer


def test_copied_number_belongs_to_someone_else():
    r = run(Claims(sebi_reg_nos=["INA990000101"], adviser_names=["Rahul Profit King"]))
    assert r.verdict == "warning_sign" and codes(r) == ["REG_NO_BELONGS_TO_OTHER"]


def test_cancelled_registration_is_a_warning():
    r = run(Claims(sebi_reg_nos=["INH990000202"]))
    assert codes(r) == ["REGISTRATION_NOT_ACTIVE"] and r.verdict == "warning_sign"


def test_not_found_in_sample_is_cant_confirm_not_warning():
    r = run(Claims(sebi_reg_nos=["INA123456789"], shares=[{"symbol": "NOPE", "exchange": "NSE"}]))
    assert r.verdict == "cant_confirm"
    assert codes(r) == ["NOT_FOUND_IN_PARTIAL_DATA", "SYMBOL_NOT_FOUND"]


def test_not_found_in_real_fresh_list_is_warning():
    r = run(Claims(sebi_reg_nos=["INA123456789"], shares=[{"symbol": "NOPE", "exchange": "NSE"}]),
            is_sample=False)
    assert codes(r) == ["NOT_IN_REGISTER", "NOT_LISTED_ON_NSE"] and r.verdict == "warning_sign"


def test_stale_data_never_says_records_match():
    old = (date.today() - timedelta(days=60)).isoformat()
    r = run(Claims(sebi_reg_nos=["INA990000101"], shares=[{"symbol": "SMPLTECH", "exchange": None}]),
            is_sample=False, as_of=old)
    assert r.verdict == "cant_confirm" and codes(r) == ["DATA_STALE", "DATA_STALE"]


def test_stale_real_data_cannot_flag_unknown_number():
    old = (date.today() - timedelta(days=60)).isoformat()
    r = run(Claims(sebi_reg_nos=["INA123456789"]), is_sample=False, as_of=old)
    assert codes(r) == ["NOT_FOUND_IN_PARTIAL_DATA"]


def test_sample_data_refused_in_production():
    r = run(Claims(sebi_reg_nos=["INA990000101"], shares=[{"symbol": "SMPLTECH", "exchange": None}]),
            env="production")
    assert r.verdict == "cant_confirm"
    assert codes(r) == ["SEBI_DATA_UNAVAILABLE", "NSE_DATA_UNAVAILABLE"]


def test_contact_mismatch_flags_copied_number():
    r = run(Claims(sebi_reg_nos=["INA990000101"], phones=["+919876543210"]))
    assert "CONTACT_MISMATCH" in codes(r) and r.verdict == "warning_sign"


def test_contact_match():
    r_sample = run(Claims(sebi_reg_nos=["INA990000101"], phones=["9990000101"]), is_sample=True)
    assert r_sample.verdict == "cant_confirm" and codes(r_sample) == ["SAMPLE_DATA_ONLY", "SAMPLE_DATA_ONLY"]
    r = run(Claims(sebi_reg_nos=["INA990000101"], phones=["9990000101"]), is_sample=False)
    assert "CONTACT_MATCHES" in codes(r) and r.verdict == "records_match"


def test_name_only_is_never_a_match():
    r = run(Claims(adviser_names=["SAMPLE Devika Iyer"]))
    assert codes(r) == ["NAME_ONLY"] and r.verdict == "cant_confirm"


def test_bse_share_not_covered():
    r = run(Claims(shares=[{"symbol": "ABC", "exchange": "BSE"}]))
    assert codes(r) == ["EXCHANGE_NOT_COVERED"]


def test_no_claims_is_cant_confirm():
    r = run(Claims())
    assert r.verdict == "cant_confirm" and not r.results and "nothing we could check" in r.summary


def test_upi_and_links_listed_as_not_checked():
    r = run(Claims(upi_ids=["x@ybl"], domains=["a.xyz"]))
    assert any("UPI" in n for n in r.not_checked) and any("Website" in n for n in r.not_checked)


@pytest.mark.parametrize("bad", ["bad-date", "2026-13-45"])
def test_loader_rejects_bad_as_of(bad):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    with pytest.raises(ValueError):
        records.load_nse_csv(conn, NSE, bad, True)


def test_loader_keeps_old_data_when_new_file_is_empty(tmp_path):
    conn = make_conn()
    empty = tmp_path / "empty.csv"
    empty.write_text("SYMBOL,NAME OF COMPANY\n")
    with pytest.raises(records.LoadError):
        records.load_nse_csv(conn, str(empty), date.today().isoformat(), False)
    assert records.active_dataset(conn, "nse").record_count == 5
