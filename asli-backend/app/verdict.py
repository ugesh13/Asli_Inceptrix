"""The rule-based verdict engine. Fixed rules decide; no model output can set a verdict.

Principles (from the Round 1 deck):
- Each result covers only the claim checked. A listed share proves the share exists, not the offer.
- If a lookup cannot be done, the answer is "Can't confirm", never "Records match".
- A flag is a warning sign, not proof of fraud.
"""
from datetime import date

from app import records
from app.normalize import digits, domain_of, names_match
from app.schemas import (VERDICT_LABEL, CheckResponse, ClaimResult, Claims, Evidence)

DISCLAIMER = ("Asli compares claims with copies of official lists. 'Records match' is not a safety "
              "guarantee: scammers copy real registration numbers. A warning is a sign to stop and "
              "check, not proof of fraud. This is not legal or investment advice. If you have lost "
              "money, call 1930 or report at cybercrime.gov.in.")
LIMIT_SEBI = ("A registered number only shows that someone with this number is registered. It does "
              "not show that this message really comes from them.")
LIMIT_SHARE = "A listed share shows the share exists. It does not make this offer real or safe."


class Ctx:
    def __init__(self, conn, settings, today: date | None = None):
        self.conn, self.s, self.today = conn, settings, today or date.today()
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


def _cant(ctype, claimed, code, why, limits, ev=None) -> ClaimResult:
    return ClaimResult(claim_type=ctype, claimed=claimed, outcome="cant_confirm", reason_code=code,
                       explanation=why, limits=limits, evidence=ev)


def check_sebi(ctx: Ctx, reg_no: str, names: list[str]) -> ClaimResult:
    src = "SEBI intermediary register"
    if not ctx.usable(ctx.sebi):
        return _cant("sebi_registration", reg_no, "SEBI_DATA_UNAVAILABLE",
                     "We could not check the SEBI register right now.", LIMIT_SEBI)
    rec = records.sebi_by_reg_no(ctx.conn, ctx.sebi, reg_no)
    ev = ctx.ev(src, ctx.sebi, rec)
    if rec is None:
        if ctx.complete_and_fresh(ctx.sebi):
            return ClaimResult(claim_type="sebi_registration", claimed=reg_no, outcome="warning",
                               reason_code="NOT_IN_REGISTER",
                               explanation=f"{reg_no} is not in our copy of the SEBI register.",
                               limits="Our copy may lag the live register by a few days.", evidence=ev)
        return _cant("sebi_registration", reg_no, "NOT_FOUND_IN_PARTIAL_DATA",
                     f"{reg_no} is not in the data we hold, but that data is a sample or out of date, "
                     "so we cannot say it is unregistered.", LIMIT_SEBI, ev)
    status = (rec.get("status") or "").lower()
    expired = False
    if rec.get("valid_until"):
        try:
            expired = date.fromisoformat(rec["valid_until"]) < ctx.today
        except ValueError:
            pass
    if status in {"cancelled", "suspended", "surrendered", "revoked", "expired"} or expired:
        return ClaimResult(claim_type="sebi_registration", claimed=reg_no, outcome="warning",
                           reason_code="REGISTRATION_NOT_ACTIVE",
                           explanation=f"{reg_no} is listed as '{status or 'expired'}' in the register.",
                           limits=LIMIT_SEBI, evidence=ev)
    if names and not any(names_match(n, rec["name"]) for n in names):
        return ClaimResult(claim_type="sebi_registration", claimed=reg_no, outcome="warning",
                           reason_code="REG_NO_BELONGS_TO_OTHER",
                           explanation=(f"{reg_no} belongs to '{rec['name']}', not to the name in the "
                                        f"message ('{names[0]}')."),
                           limits="Names can be spelled differently; check the register entry yourself.",
                           evidence=ev)
    if ctx.sebi.is_sample:
        return _cant("sebi_registration", reg_no, "SAMPLE_DATA_ONLY",
                     f"{reg_no} matched a row in the simulated SEBI sample list, not the official register.",
                     LIMIT_SEBI, ev)
    if not ctx.fresh(ctx.sebi):
        return _cant("sebi_registration", reg_no, "DATA_STALE",
                     "The number was in our copy of the register, but that copy is out of date.",
                     LIMIT_SEBI, ev)
    who = f" ('{rec['name']}')" if not names else ""
    return ClaimResult(claim_type="sebi_registration", claimed=reg_no, outcome="match",
                       reason_code="REGISTERED_NAME_MATCHES" if names else "REGISTERED_NO_NAME_GIVEN",
                       explanation=f"{reg_no} is registered{who}" + (" and the name matches." if names else
                                   ". The message gave no name to compare."),
                       limits=LIMIT_SEBI, evidence=ev)


def check_contacts(ctx: Ctx, reg_no: str, claims: Claims) -> ClaimResult | None:
    """Scammers copy a real number but give their own phone/e-mail/site. Compare like with like."""
    if not ctx.usable(ctx.sebi):
        return None
    rec = records.sebi_by_reg_no(ctx.conn, ctx.sebi, reg_no)
    if not rec:
        return None
    mismatches, compared = [], 0
    if claims.phones and rec.get("phone"):
        compared += 1
        reg_phones = {digits(p) for p in rec["phone"].split(";")}
        if not any(digits(p) in reg_phones for p in claims.phones):
            mismatches.append("phone")
    if claims.emails and rec.get("email"):
        compared += 1
        if not any(e.lower() == rec["email"].lower() for e in claims.emails):
            mismatches.append("e-mail")
    if claims.domains and rec.get("website"):
        compared += 1
        if not any(domain_of(d) == domain_of(rec["website"]) for d in claims.domains):
            mismatches.append("website")
    if compared == 0:
        return None
    ev = ctx.ev("SEBI intermediary register (contact details)", ctx.sebi,
                {"reg_no": rec["reg_no"], "name": rec["name"]})
    if mismatches:
        verb = "differs" if len(mismatches) == 1 else "differ"
        return ClaimResult(claim_type="contact_details", claimed=", ".join(mismatches), outcome="warning",
                           reason_code="CONTACT_MISMATCH",
                           explanation=(f"The {', '.join(mismatches)} in the message {verb} from the "
                                        f"register entry for {reg_no}. Contact the adviser only through "
                                        "the details in the register."),
                           limits="Advisers can have more than one number; this is a warning sign, not proof.",
                           evidence=ev)
    if ctx.sebi.is_sample:
        return _cant("contact_details", "contact details", "SAMPLE_DATA_ONLY",
                     f"The contact details matched a row in the simulated SEBI sample list for {reg_no}, not the official register.",
                     LIMIT_SEBI, ev)
    return ClaimResult(claim_type="contact_details", claimed="contact details", outcome="match",
                       reason_code="CONTACT_MATCHES",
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
                     "The message names a BSE share. Version 1 checks NSE only.", LIMIT_SHARE)
    if not ctx.usable(ctx.nse):
        return _cant("listed_share", sym, "NSE_DATA_UNAVAILABLE", "We could not check the NSE list.", LIMIT_SHARE)
    rec = records.nse_by_symbol(ctx.conn, ctx.nse, sym)
    ev = ctx.ev(src, ctx.nse, rec)
    if rec is None:
        if exch == "NSE" and ctx.complete_and_fresh(ctx.nse):
            return ClaimResult(claim_type="listed_share", claimed=f"NSE: {sym}", outcome="warning",
                               reason_code="NOT_LISTED_ON_NSE",
                               explanation=f"The message says {sym} trades on NSE, but it is not on NSE's list.",
                               limits="Symbols change after mergers and renames; check the company name.",
                               evidence=ev)
        return _cant("listed_share", sym, "SYMBOL_NOT_FOUND",
                     f"We did not find {sym} in the NSE data we hold.", LIMIT_SHARE, ev)
    if ctx.nse.is_sample:
        return _cant("listed_share", sym, "SAMPLE_DATA_ONLY",
                     f"{sym} matched a row in the simulated NSE sample list, not the official list.",
                     LIMIT_SHARE, ev)
    if not ctx.fresh(ctx.nse):
        return _cant("listed_share", sym, "DATA_STALE", "Found, but our copy of the NSE list is out of date.",
                     LIMIT_SHARE, ev)
    return ClaimResult(claim_type="listed_share", claimed=sym, outcome="match", reason_code="LISTED_ON_NSE",
                       explanation=f"{sym} ({rec['company_name']}) is listed on NSE.", limits=LIMIT_SHARE,
                       evidence=ev)


def decide(ctx: Ctx, claims: Claims, extracted_by: str = "rules") -> CheckResponse:
    results: list[ClaimResult] = []
    for reg in claims.sebi_reg_nos:
        results.append(check_sebi(ctx, reg, claims.adviser_names))
        c = check_contacts(ctx, reg, claims)
        if c:
            results.append(c)
    if not claims.sebi_reg_nos:
        results += [check_name_only(ctx, n) for n in claims.adviser_names]
    results += [check_share(ctx, s) for s in claims.shares]

    outcomes = [r.outcome for r in results]
    if "warning" in outcomes:
        verdict = "warning_sign"
    elif outcomes and all(o == "match" for o in outcomes):
        verdict = "records_match"
    else:
        verdict = "cant_confirm"

    n_w, n_m, n_c = outcomes.count("warning"), outcomes.count("match"), outcomes.count("cant_confirm")
    summary = (f"{n_w} warning, {n_m} match, {n_c} can't confirm." if results else
               "We found nothing we could check: no SEBI registration number, adviser name or share symbol.")

    contradictions: list[str] = []
    if len(claims.sebi_reg_nos) > 1:
        contradictions.append("The message cites multiple SEBI registration numbers.")
    for r in results:
        if r.claim_type == "sebi_registration" and r.reason_code == "NAME_MISMATCH":
            contradictions.append(
                f"{r.claimed} is in the SEBI register under a different name than claimed in the message."
            )
        if r.claim_type == "contact_details" and r.reason_code == "CONTACT_MISMATCH":
            reg = (r.evidence.record or {}).get("reg_no") if r.evidence else None
            who = reg or "the SEBI register entry"
            contradictions.append(
                f"{who} is in the register, but the {r.claimed} in this message contradicts that record."
            )

    upi_signals: list[dict] = []
    for upi in claims.upi_ids:
        if "@" in upi:
            handle, psp = upi.split("@", 1)
            is_valid_psp = "valid" in psp.lower()
            note = (
                f"Uses '@{psp}' — still confirm the registered payee name in SEBI Check and your UPI app before paying."
                if is_valid_psp
                else f"Money goes to '{handle}' on '@{psp}', not necessarily the named adviser. Legitimate SEBI intermediaries use '@valid' UPI handles."
            )
            upi_signals.append({
                "upi_id": upi,
                "handle": handle,
                "psp": psp,
                "signal": "valid_suffix" if is_valid_psp else "unverified_payee",
                "note": note,
            })

    not_checked = []
    if claims.upi_ids:
        not_checked.append("Payee (UPI ID): shown above as a payment destination signal only, not proof. Verify @valid handles on SEBI Check.")
    if claims.domains:
        not_checked.append("Website or app links: not checked in version 1.")
    not_checked.append("Wording of the message (scam patterns): not checked in version 1.")

    notice = None
    if any(r.evidence and r.evidence.is_sample_data for r in results) or \
            (ctx.sebi and ctx.sebi.is_sample) or (ctx.nse and ctx.nse.is_sample):
        made_up = [n for n, ds in (("SEBI register", ctx.sebi), ("NSE share list", ctx.nse)) if ds and ds.is_sample]
        notice = (f"SAMPLE DATA: the {' and '.join(made_up) or 'list'} on this server is a small, made-up sample, "
                  "not the real records. Results are for testing the prototype only.")

    return CheckResponse(verdict=verdict, verdict_label=VERDICT_LABEL[verdict], summary=summary,
                         results=results, contradictions=contradictions, upi_signals=upi_signals,
                         not_checked=not_checked, data_notice=notice,
                         disclaimer=DISCLAIMER, extracted_by=extracted_by)
