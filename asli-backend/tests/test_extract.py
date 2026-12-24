import time

import pytest

from app.extract import extract_claims


def ex(t):
    return extract_claims(t, 4000)


def test_reg_numbers_with_spaces_and_case():
    c = ex("Reg no: ina 990000101 and INH-990000201")
    assert c.sebi_reg_nos == ["INA990000101", "INH990000201"]


def test_share_forms():
    c = ex("Buy NSE: SMPLPOWER, also #SMPLTECH and BSE:XYZCO")
    got = {(s["symbol"], s["exchange"]) for s in c.shares}
    assert ("SMPLPOWER", "NSE") in got and ("SMPLTECH", None) in got and ("XYZCO", "BSE") in got


def test_contacts_and_upi_are_separated():
    c = ex("Call +91 98765 43210, mail a.b@gmail.com, pay vip.profit@ybl, visit https://www.fast-club.xyz/join")
    assert c.phones == ["+919876543210"]
    assert c.emails == ["a.b@gmail.com"]
    assert c.upi_ids == ["vip.profit@ybl"]
    assert c.domains == ["fast-club.xyz"]


def test_adviser_name():
    c = ex("SEBI Registered Investment Adviser: Asha Rao Advisory INA990000101")
    assert c.adviser_names == ["Asha Rao Advisory"]


def test_zero_width_and_fullwidth_obfuscation():
    c = ex("I\u200bNA990000101 and ＩＮＨ990000201")
    assert "INH990000201" in c.sebi_reg_nos


def test_nothing_to_check():
    c = ex("Hello, guaranteed 50% returns every week!!!")
    assert not (c.sebi_reg_nos or c.shares or c.adviser_names)


def test_caps_number_of_items():
    c = ex(" ".join(f"INA99000{i:04d}" for i in range(50)))
    assert len(c.sebi_reg_nos) == 5


@pytest.mark.parametrize("text, domains", [
    ("see https://www.fast-club.xyz/join?x=a.com now", ["fast-club.xyz"]),
    ("https://t.me/winners or wa.me/919876543210", ["t.me", "wa.me"]),
    ("Visit winners.in. Rs.4.5 lakh, e.g. today", ["winners.in"]),
    ("shop.example.co.in:8080/a", ["shop.example.co.in"]),
    ("mail a.b@firm.co.in", []),
])
def test_links(text, domains):
    assert ex(text).domains == domains


def test_upi_and_email_boundaries():
    c = ex("Pay -rahul.k77@okbank. Mail .help@firm-one.com!")
    assert c.upi_ids == ["rahul.k77@okbank"] and c.emails == ["help@firm-one.com"]


@pytest.mark.parametrize("piece", ["a.", "a-", "a@", "a@a.", "9", "IN", "a", "name: A ", "x.com ",
                                   "join ", "guaranteed ", "5% ", "share ", "SEBI no ", "after joining ", "BUY INFY "])
def test_no_text_can_keep_the_server_busy(piece):
    """'a.' repeated 2,000 times used to take a quarter of a second."""
    text = (piece * 4000)[:4000]
    start = time.perf_counter()
    ex(text)
    assert time.perf_counter() - start < 0.2
