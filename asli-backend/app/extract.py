"""Rule-based field extraction from pasted text.

The input is untrusted. We only pull out patterns; nothing in the text can change a rule,
a verdict or a query (all lookups are parameterised).
"""
import re

from app.normalize import clean_text, domain_of
from app.schemas import Claims

REG_NO = re.compile(r"\b(IN[A-Z])[\s\-]?(\d{9})\b", re.I)
SHARE_EXCH = re.compile(r"\b(NSE|BSE)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b")
SHARE_TAG = re.compile(r"(?:^|\s)[#$]([A-Z][A-Z0-9]{2,19})\b")
SHARE_WORD = re.compile(r"\b(?:symbol|stock|share|scrip)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b", re.I)
PHONE = re.compile(r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)")
EMAIL = re.compile(r"\b[\w.+\-]{1,64}@[\w\-]{1,63}(?:\.[\w\-]{1,63})+\b")
UPI = re.compile(r"\b[\w.\-]{2,64}@(?!gmail|yahoo|outlook|hotmail)[a-z]{2,20}\b(?!\.)", re.I)
URL = re.compile(r"\b(?:https?://)?(?:www\.)?([a-z0-9\-]{1,63}(?:\.[a-z0-9\-]{1,63})*\."
                 r"(?:com|in|net|org|co|io|app|xyz|info|biz|online|site|top|live|pro))\b(?:/[^\s]*)?", re.I)
NAME = re.compile(r"(?:SEBI[\s\-]*registered\s+)?(?:investment\s+)?(?:adviser|advisor|analyst|RA|IA|"
                  r"research\s+analyst|name)\s*[:\-]\s*([A-Z][A-Za-z.&' ]{2,60}?)(?=\s*(?:[,|\n(]|reg|SEBI|IN[A-Z]\s?\d|$))",
                  re.I | re.M)


def _dedupe(items, cap=5):
    out = []
    for i in items:
        if i and i not in out:
            out.append(i)
    return out[:cap]


def extract_claims(raw: str, max_chars: int) -> Claims:
    text = clean_text(raw, max_chars)
    regs = _dedupe(f"{m.group(1).upper()}{m.group(2)}" for m in REG_NO.finditer(text))
    shares = [{"symbol": m.group(2).upper(), "exchange": m.group(1).upper()} for m in SHARE_EXCH.finditer(text)]
    shares += [{"symbol": m.group(1).upper(), "exchange": None} for m in SHARE_TAG.finditer(text)]
    shares += [{"symbol": m.group(1).upper(), "exchange": None} for m in SHARE_WORD.finditer(text)]
    seen, uniq = set(), []
    for s in shares:
        if s["symbol"] not in seen and not REG_NO.fullmatch(s["symbol"]):
            seen.add(s["symbol"])
            uniq.append(s)
    emails = _dedupe(m.group(0).lower() for m in EMAIL.finditer(text))
    upis = _dedupe(m.group(0).lower() for m in UPI.finditer(text) if m.group(0).lower() not in emails)
    email_domains = {e.split("@")[1] for e in emails}
    domains = _dedupe(domain_of(m.group(1)) for m in URL.finditer(text)
                      if domain_of(m.group(1)) not in email_domains)
    names = _dedupe(" ".join(m.group(1).split()).strip(" .") for m in NAME.finditer(text))
    names = [n for n in names if len(n) >= 3 and not REG_NO.search(n)][:3]
    return Claims(sebi_reg_nos=regs, adviser_names=names, shares=uniq[:5],
                  phones=_dedupe(re.sub(r"[\s\-]", "", m.group(0)) for m in PHONE.finditer(text)),
                  emails=emails, domains=domains, upi_ids=upis)
