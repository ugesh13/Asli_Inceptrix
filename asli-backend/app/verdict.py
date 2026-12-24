"""The rule-based verdict engine. Fixed rules decide; no model output can set a verdict.

Principles (from the Round 1 deck):
- Each result covers only the claim checked. A listed share proves the share exists, not the offer.
- If a lookup cannot be done, the answer is "Can't confirm", never "Records match".
- "Records match" needs real data that is recent. Sample or old data can't produce it.
- A flag is a warning sign, not proof of fraud.

asli-cf-worker/rules.js is the same engine for the Cloudflare site. tests/engine/ holds the cases
both must pass and the wording both must produce: change them together.
"""
import re
from datetime import date, datetime, timedelta, timezone
from itertools import islice

from app import records
from app.normalize import digits, domain_of, names_match
from app.schemas import (VERDICT_LABEL, WORDING_LABEL, CheckResponse, ClaimResult, Claims, Evidence)

DISCLAIMER = ("Asli compares claims with copies of official lists. 'Records match' is not a safety "
              "guarantee: scammers copy real registration numbers. A warning is a sign to stop and "
              "check, not proof of fraud. This is not legal or investment advice. If you have lost "
              "money, call 1930 or report at cybercrime.gov.in.")
LIMIT_SEBI = ("A registered number only shows that someone with this number is registered. It does "
              "not show that this message really comes from them.")
LIMIT_SHARE = "A listed share shows the share exists. It does not make this offer real or safe."
CONTACT_KIND = {"phone": "phone number", "email": "email address", "website": "website"}
LIMIT_CONTACT = "Advisers can have more than one number; this is a warning sign, not proof."
# An empty status is normal: SEBI's public pages list only registered firms and show no status.
ACTIVE_STATUS = {"", "active", "registered", "valid"}
NOT_ACTIVE_WORDS = ("cancel", "suspend", "surrender", "revoke", "expire", "lapse", "barred", "inactive", "not active")
FUND = re.compile(r"BEES$|ETF")  # NIFTYBEES, CPSEETF: on NSE, but not in its list of shares
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def india_today() -> date:
    """The lists and their expiry dates are Indian, whatever time zone the server runs in."""
    return datetime.now(timezone(timedelta(hours=5, minutes=30))).date()


def day(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def count(n: int, one: str, many: str) -> str:
    return f"{n} {one if n == 1 else many}"


def join(words: list[str]) -> str:
    """phone / phone and email / phone, email and website"""
    return " and ".join([", ".join(words[:-1]), words[-1]]) if len(words) > 1 else words[0]


class Ctx:
    def __init__(self, conn, settings, today: date | None = None):
        self.conn, self.s, self.today = conn, settings, today or india_today()
        self.sebi = records.active_dataset(conn, "sebi")
        self.nse = records.active_dataset(conn, "nse")

    def usable(self, ds) -> bool:
        """Data we may rely on at all. Sample data is refused in production."""
        return ds is not None and not (ds.is_sample and self.s.is_production)

    def complete_and_fresh(self, ds) -> bool:
        """Only a real, recent, full list may turn 'not found' into a warning."""
        return self.usable(ds) and not ds.is_sample and ds.age_days(self.today) <= self.s.max_data_age_days

    def fresh(self, ds) -> bool:
        return ds.age_days(self.today) <= self.s.max_data_age_days

    def ev(self, source, ds, rec=None) -> Evidence:
        return Evidence(source=source, dataset_as_of=ds.as_of if ds else None,
                        is_sample_data=bool(ds and ds.is_sample), record=rec)


def _cant(ctype, claimed, code, why, limits, ev=None, said=None) -> ClaimResult:
    return ClaimResult(claim_type=ctype, claimed=claimed, in_message=said or [claimed], outcome="cant_confirm",
                       reason_code=code, explanation=why, limits=limits, evidence=ev)


def check_sebi(ctx: Ctx, reg_no: str, names: list[str]) -> ClaimResult:
    src = "SEBI intermediary register"
    if not ctx.usable(ctx.sebi):
        return _cant("sebi_registration", reg_no, "SEBI_DATA_UNAVAILABLE",
                     "We could not check the SEBI register right now.", LIMIT_SEBI)
    rec = records.sebi_by_reg_no(ctx.conn, ctx.sebi, reg_no)
    ev = ctx.ev(src, ctx.sebi, rec)
    if rec is None:
        if ctx.complete_and_fresh(ctx.sebi):
            return ClaimResult(claim_type="sebi_registration", claimed=reg_no, in_message=[reg_no],
                               outcome="warning", reason_code="NOT_IN_REGISTER",
                               explanation=f"{reg_no} is not in our copy of the SEBI register.",
                               limits="Our copy may lag the live register by a few days.", evidence=ev)
        return _cant("sebi_registration", reg_no, "NOT_FOUND_IN_PARTIAL_DATA",
                     f"{reg_no} is not in the data we hold, but that data is a sample or out of date, "
                     "so we cannot say it is unregistered.", LIMIT_SEBI, ev)
    status = (rec.get("status") or "").strip().lower()
    if any(w in status for w in NOT_ACTIVE_WORDS):
        return ClaimResult(claim_type="sebi_registration", claimed=reg_no, in_message=[reg_no], outcome="warning",
                           reason_code="REGISTRATION_NOT_ACTIVE",
                           explanation=f"{reg_no} is listed as '{status}' in the register.",
                           limits=LIMIT_SEBI, evidence=ev)
    try:
        ended = date.fromisoformat(rec.get("valid_until") or "") < ctx.today
    except ValueError:  # empty, or a word such as "Perpetual"
        ended = False
    if ended:
        return ClaimResult(claim_type="sebi_registration", claimed=reg_no, in_message=[reg_no], outcome="warning",
                           reason_code="REGISTRATION_NOT_ACTIVE",
                           explanation=f"{reg_no} is in the register, but that registration ended on {day(rec['valid_until'])}.",
                           limits=LIMIT_SEBI, evidence=ev)
    same = [n for n in names if names_match(n, rec["name"])]
    if names and not same:
        return ClaimResult(claim_type="sebi_registration", claimed=reg_no, in_message=[reg_no, names[0]],
                           outcome="warning", reason_code="REG_NO_BELONGS_TO_OTHER",
                           explanation=(f"{reg_no} belongs to '{rec['name']}', not to the name in the "
                                        f"message ('{names[0]}')."),
                           limits="Names can be spelled differently; check the register entry yourself.",
                           evidence=ev)
    said = [reg_no, *same]
    if status not in ACTIVE_STATUS:
        return _cant("sebi_registration", reg_no, "STATUS_UNCLEAR",
                     f"The register lists {reg_no} as '{status}'. We can't tell from that whether it is active.",
                     LIMIT_SEBI, ev, said)
    if ctx.sebi.is_sample:
        return _cant("sebi_registration", reg_no, "SAMPLE_DATA_ONLY",
                     f"{reg_no} matched a row in the simulated SEBI sample list, not the official register.",
                     LIMIT_SEBI, ev, said)
    if not ctx.fresh(ctx.sebi):
        return _cant("sebi_registration", reg_no, "DATA_STALE",
                     "The number was in our copy of the register, but that copy is out of date.",
                     LIMIT_SEBI, ev, said)
    who = f" ('{rec['name']}')" if not names else ""
    return ClaimResult(claim_type="sebi_registration", claimed=reg_no, in_message=said, outcome="match",
                       reason_code="REGISTERED_NAME_MATCHES" if names else "REGISTERED_NO_NAME_GIVEN",
                       explanation=f"{reg_no} is registered{who}" + (" and the name matches." if names else
                                   ". The message gave no name to compare."),
                       limits=LIMIT_SEBI, evidence=ev)


def check_contacts(ctx: Ctx, reg_no: str, claims: Claims) -> ClaimResult | None:
    """Scammers copy a real number but give their own phone/email/site. Compare like with like."""
    if not ctx.usable(ctx.sebi):
        return None
    rec = records.sebi_by_reg_no(ctx.conn, ctx.sebi, reg_no)
    if not rec:
        return None
    compare = (
        ("phone", claims.phones, digits, (rec.get("phone") or "").split(";")),
        ("email", claims.emails, str.lower, [rec.get("email") or ""]),
        ("website", claims.domains, domain_of, [rec.get("website") or ""]),
    )
    # Per kind that both sides give: is each value in the message also in the register entry?
    pairs = []
    for kind, given, norm, listed in compare:
        known = {norm(v) for v in listed} - {""}
        if given and known:
            pairs.append((kind, {v: norm(v) in known for v in given}))
    if not pairs:
        return None
    different = [kind for kind, given in pairs if not any(given.values())]
    partly = [kind for kind, given in pairs if any(given.values()) and not all(given.values())]
    odd = [v for kind, given in pairs if kind in (different or partly) for v, ok in given.items() if not ok]
    agree = [v for _, given in pairs for v, ok in given.items() if ok]
    ev = ctx.ev("SEBI intermediary register (contact details)", ctx.sebi,
                {"reg_no": rec["reg_no"], "name": rec["name"], **{kind: rec[kind] for kind, _ in pairs}})
    if different:
        verb = "differs" if len(different) == 1 else "differ"
        return ClaimResult(claim_type="contact_details", claimed=", ".join(different), in_message=odd,
                           outcome="warning", reason_code="CONTACT_MISMATCH",
                           explanation=(f"The {join(different)} in the message {verb} from the "
                                        f"register entry for {reg_no}. Contact the adviser only through "
                                        "the details in the register."),
                           limits=LIMIT_CONTACT, evidence=ev)
    if partly:
        return _cant("contact_details", ", ".join(partly), "CONTACT_PARTLY_MATCHES",
                     f"The message gives more than one {CONTACT_KIND[partly[0]]}. One is in the register entry for {reg_no}, "
                     "another is not. Use only the details in the register.",
                     "Advisers can have more than one number, so an extra one is not proof of fraud.", ev, odd)
    if ctx.sebi.is_sample:
        return _cant("contact_details", "contact details", "SAMPLE_DATA_ONLY",
                     f"The contact details matched a row in the simulated SEBI sample list for {reg_no}, not the official register.",
                     LIMIT_SEBI, ev, agree)
    if not ctx.fresh(ctx.sebi):
        return _cant("contact_details", "contact details", "DATA_STALE",
                     f"The contact details agree with our copy of the register entry for {reg_no}, but that copy is out of date.",
                     LIMIT_SEBI, ev, agree)
    return ClaimResult(claim_type="contact_details", claimed="contact details", in_message=agree,
                       outcome="match", reason_code="CONTACT_MATCHES",
                       explanation=f"The contact details we could compare agree with the register entry for {reg_no}.",
                       limits=LIMIT_SEBI, evidence=ev)


def check_name_only(ctx: Ctx, name: str) -> ClaimResult:
    lim = "Without a registration number we cannot tie a name to one register entry."
    if not ctx.usable(ctx.sebi):
        return _cant("adviser_name", name, "SEBI_DATA_UNAVAILABLE", "We could not check the SEBI register.", lim)
    hits = records.sebi_by_name(ctx.conn, ctx.sebi, name)
    ev = ctx.ev("SEBI intermediary register", ctx.sebi, {"matches": hits[:3]} if hits else None)
    if hits:
        return _cant("adviser_name", name, "NAME_ONLY",
                     "An entity with this name is registered, but the message gives no registration "
                     "number, and anyone can use a real adviser's name. Ask for the number.", lim, ev)
    return _cant("adviser_name", name, "NAME_NOT_FOUND",
                 "We found no exact match for this name. It may be spelled differently.", lim, ev)


def check_share(ctx: Ctx, share: dict) -> ClaimResult:
    sym, exch = share["symbol"], share.get("exchange")
    src = "NSE list of listed equities"
    if exch == "BSE":
        return _cant("listed_share", f"BSE: {sym}", "EXCHANGE_NOT_COVERED",
                     "The message names a BSE share. We only hold NSE's list, so we can't check it.", LIMIT_SHARE, said=[sym])
    if not ctx.usable(ctx.nse):
        return _cant("listed_share", sym, "NSE_DATA_UNAVAILABLE", "We could not check the NSE list.", LIMIT_SHARE)
    rec = records.nse_by_symbol(ctx.conn, ctx.nse, sym)
    ev = ctx.ev(src, ctx.nse, rec)
    if rec is None:
        if FUND.search(sym):
            return _cant("listed_share", sym, "FUND_NOT_COVERED",
                         f"{sym} looks like an exchange-traded fund. Funds are on a separate NSE list that we don't hold.",
                         LIMIT_SHARE, ev)
        if exch == "NSE" and ctx.complete_and_fresh(ctx.nse):
            return ClaimResult(claim_type="listed_share", claimed=f"NSE: {sym}", in_message=[sym],
                               outcome="warning", reason_code="NOT_LISTED_ON_NSE",
                               explanation=f"The message says {sym} trades on NSE, but it is not on NSE's main list of shares.",
                               limits="Small-company (SME) shares are on a separate NSE list that we don't hold, and "
                                      "symbols change after mergers. Check the company name on NSE's website.",
                               evidence=ev)
        return _cant("listed_share", sym, "SYMBOL_NOT_FOUND",
                     f"We did not find {sym} in the NSE data we hold.", LIMIT_SHARE, ev)
    if ctx.nse.is_sample:
        return _cant("listed_share", sym, "SAMPLE_DATA_ONLY",
                     f"{sym} matched a row in the simulated NSE sample list, not the official list.",
                     LIMIT_SHARE, ev)
    if not ctx.fresh(ctx.nse):
        return _cant("listed_share", sym, "DATA_STALE",
                     f"{sym} is in our copy of the NSE list, but that copy is out of date.",
                     LIMIT_SHARE, ev)
    return ClaimResult(claim_type="listed_share", claimed=sym, in_message=[sym], outcome="match",
                       reason_code="LISTED_ON_NSE",
                       explanation=f"{sym} ({rec['company_name']}) is listed on NSE.", limits=LIMIT_SHARE,
                       evidence=ev)


def real_but(results: list[ClaimResult]) -> str | None:
    """What a match is worth beside warning signs in the wording. Says "real" only when every share, or number, matched."""
    for kind, one, more in (("listed_share", "The share is", "The shares are"),
                            ("sebi_registration", "The registration is", "The registrations are")):
        found = [r.outcome for r in results if r.claim_type == kind]
        if found and all(o == "match" for o in found):
            return f"{one if len(found) == 1 else more} real, but that doesn't make this offer safe."
    return None


def decide(ctx: Ctx, claims: Claims, extracted_by: str = "rules") -> CheckResponse:
    results: list[ClaimResult] = []
    for reg in claims.sebi_reg_nos:
        results.append(check_sebi(ctx, reg, claims.adviser_names))
        c = check_contacts(ctx, reg, claims)
        if c:
            results.append(c)
    if not claims.sebi_reg_nos:
        results += [check_name_only(ctx, n) for n in claims.adviser_names]
    # Words in capitals beside "buy" or "target" are shares only when NSE lists them.
    listed = (s for s in claims.maybe_symbols if ctx.nse and records.nse_by_symbol(ctx.conn, ctx.nse, s))
    bare = [{"symbol": s, "exchange": None} for s in islice(listed, 5 - len(claims.shares))]
    results += [check_share(ctx, s) for s in [*claims.shares, *bare]]

    outcomes = [r.outcome for r in results]
    if "warning" in outcomes:
        verdict = "warning_sign"
    elif outcomes and all(o == "match" for o in outcomes):
        verdict = "records_match"
    else:
        verdict = "cant_confirm"

    n_w, n_m, n_c = outcomes.count("warning"), outcomes.count("match"), outcomes.count("cant_confirm")
    # With warning signs in the wording, the answer never leads with "Records match", nor counts matches in its summary.
    where = " in the records" if claims.wording else ""
    parts = [text for n, text in ((n_w, count(n_w, "warning sign", "warning signs") + where),
                                  (0 if claims.wording else n_m, count(n_m, "record matches", "records match")),
                                  (n_c, count(n_c, "claim we can't confirm", "claims we can't confirm"))) if n]
    summary = (", ".join(parts) + "." if parts else
               "We found nothing we could check: no SEBI registration number, adviser name or share symbol.")
    if claims.wording and (real := real_but(results)):
        summary = f"{real} {summary}" if parts else real

    contradictions: list[str] = []
    if len(claims.sebi_reg_nos) > 1:
        contradictions.append("The message gives more than one SEBI registration number.")
    for r in results:
        if r.claim_type == "sebi_registration" and r.reason_code == "REG_NO_BELONGS_TO_OTHER":
            contradictions.append(
                f"{r.claimed} is in the SEBI register under a different name from the one in this message."
            )
        if r.claim_type == "contact_details" and r.reason_code == "CONTACT_MISMATCH":
            kinds = r.claimed.split(", ")
            theirs = "is not the one listed there" if len(kinds) == 1 else "are not the ones listed there"
            contradictions.append(
                f"{r.evidence.record['reg_no']} is in the register, but the {join(kinds)} in this message {theirs}."
            )

    upi_signals: list[dict] = []
    for upi in claims.upi_ids:
        if "@" in upi:
            handle, psp = upi.split("@", 1)
            # SEBI's format is '@valid' plus the bank's name (abc.brk@validhdfc), so it must come first.
            is_valid_psp = psp.lower().startswith("valid")
            note = (
                f"'@{psp}' is the form SEBI has asked registered firms to use. Still check the payee's name in "
                "SEBI Check and in your UPI app before you pay."
                if is_valid_psp else
                f"Money would go to '{handle}' on '@{psp}', which may not be the adviser named. SEBI has asked "
                "registered firms to collect money through UPI IDs with '@valid' before the bank's name."
            )
            upi_signals.append({
                "upi_id": upi,
                "handle": handle,
                "psp": psp,
                "signal": "valid_suffix" if is_valid_psp else "unverified_payee",
                "note": note,
            })

    not_checked = []
    compared = {field for r in results if r.claim_type == "contact_details" for field in r.evidence.record}
    alone = [CONTACT_KIND[kind] for kind, given in (("phone", claims.phones), ("email", claims.emails))
             if given and kind not in compared]
    if alone:
        not_checked.append(f"The {join(alone)}: we had nothing in the register to compare {'it' if len(alone) == 1 else 'them'} with.")
    if claims.upi_ids:
        not_checked.append("Who owns the UPI ID: we can't look that up. Check it on SEBI Check before you pay.")
    if claims.domains:
        not_checked.append("Website or app links: we don't open them or check where they lead.")
    not_checked.append("The wording, beyond a few common warning phrases. A scam can be written without any of them.")

    lists = [(name, ds) for name, ds in (("SEBI register", ctx.sebi), ("NSE share list", ctx.nse)) if ds]
    notices = []
    made_up = [name for name, ds in lists if ds.is_sample]
    if made_up:
        what = "is a small, made-up sample" if len(made_up) == 1 else "are small, made-up samples"
        notices.append(f"SAMPLE DATA: the {join(made_up)} on this server {what}, not the real records. "
                       "Results are for testing the prototype only.")
    notices += [f"OUT OF DATE: our copy of the {name} is from {day(ds.as_of)}. Until it is updated we can't "
                "confirm anything from it." for name, ds in lists if not ds.is_sample and not ctx.fresh(ds)]
    notice = " ".join(notices) or None

    return CheckResponse(verdict=verdict, verdict_label=WORDING_LABEL if claims.wording else VERDICT_LABEL[verdict], summary=summary,
                         results=results, contradictions=contradictions, upi_signals=upi_signals, wording=claims.wording,
                         not_checked=not_checked, data_notice=notice,
                         disclaimer=DISCLAIMER, extracted_by=extracted_by)
