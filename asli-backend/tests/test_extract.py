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
