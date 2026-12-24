"""Rule-based field extraction from pasted text.

The input is untrusted. We only pull out patterns; nothing in the text can change a rule,
a verdict or a query (all lookups are parameterised).

The patterns use re.ASCII so that a number still starts and ends cleanly when Hindi text touches
it, and so that asli-cf-worker/rules.js, where \\w and \\b are always ASCII, finds the same things.
"""
import re

from app.normalize import clean_text, domain_of
from app.schemas import Claims
from app.wording import find_wording

A = re.ASCII
REG_NO = re.compile(r"\b(IN[A-Z])[\s\-]?(\d{9})\b", A | re.I)
SHARE_EXCH = re.compile(r"\b(NSE|BSE)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b", A)
# BSE lists shares under six-digit numbers starting with 5: "BSE: 500325", "BSE scrip code 500325".
BSE_CODE = re.compile(r"\bBSE(?:\s(?:scrip\s)?code)?\s{0,3}[:\-]?\s{0,3}(5\d{5})\b", A | re.I)
SHARE_TAG = re.compile(r"(?:^|\s)[#$]([A-Z][A-Z0-9]{2,19})\b", A)
SHARE_WORD = re.compile(r"\b(?:symbol|stock|share|scrip)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b", A | re.I)
# A symbol with nothing in front of it ("Buy INFY and TCS now") counts only in capitals, in a sentence with one of
# these words, and when it is on NSE's list: verdict.decide() drops the rest.
SHARE_CUE = re.compile(r"\b(?:buy|buying|sell|selling|hold|accumulate|stocks?|shares?|scrips?|symbols?|targets?|tgt|cmp|stop\s?loss|intraday|invest|investing)\b(?!\s+(?:your|this|with|it)\b)|खरीद|बेच|शेयर|स्टॉक|टारगेट|लक्ष्य", A | re.I)
SENTENCE_END = re.compile(r"[!?।]|\.(?=\s|$)|\n\s*\n", A)
BARE_SYMBOL = re.compile(r"(?<![\w&@.\-/#$])[A-Z0-9]+(?:[&\-][A-Z0-9]+)*(?![\w&@\-/]|\.\w)", A)
NEVER_SYMBOLS = frozenset("BUY SELL SEBI UPI OTP KYC NSE BSE MCX SIP IPO VIP".split())
# On NSE's list, but also words people shout. They count only when the sentence isn't all in capitals.
WORD_SYMBOLS = frozenset(("ACCURACY ACE ADVANCE ALLTIME AMBER APEX BANG BETA BI CLEAN CREST CROWN CUB CUPID DEEP DOLLAR ELEVATE EMPOWER ETERNAL FACT FLAIR FOCUS FUSION "
                          "GATEWAY GERMAN GLOBAL GLOBE GOODLUCK HITECH IDEA KNACK LANDMARK LOVABLE MARATHON MARINE OIL PAKKA PAR POWERICA "
                          "PREMIER PRESTIGE PRIORITY RACE RAIN RAINBOW RELIABLE RETAIL ROUTE SAB SAFARI SMT SPECTRUM STAR SUNSHINE SUPREME TAKE TI TOTAL VITAL WEALTH WHEELS").split())
PHONE = re.compile(r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)", A)
# Each pattern below may only start where a word starts (the lookbehind), so text such as "a.a.a.a..."
# is read once, not once per letter. test_extract.py times this.
EMAIL = re.compile(r"(?<![\w.+\-])[\w.+\-]{1,64}@[\w\-]{1,63}(?:\.[\w\-]{1,63})+\b", A)
# A UPI ID has no dot after the '@' (that makes it an email address), but a full stop may follow it.
UPI = re.compile(r"(?<![\w.\-])[\w.\-]{2,64}@(?!gmail|yahoo|outlook|hotmail)[a-z]{2,20}(?![\w\-]|\.\w)", A | re.I)
HOST = re.compile(r"(?<![\w.\-])([a-z0-9\-]+(?:\.[a-z0-9\-]+)+)(?:/\S*)?", A | re.I)
TLDS = frozenset("com in net org co io app xyz info biz online site top live pro me ly link club vip".split())
NAME = re.compile(r"(?:SEBI[\s\-]*registered\s+)?(?:investment\s+)?(?:adviser|advisor|analyst|RA|IA|"
                  r"research\s+analyst|name)\s*[:\-]\s*([A-Z][A-Za-z.&' ]{2,60}?)(?=\s*(?:[,|\n(]|reg|SEBI|IN[A-Z]\s?\d|$))",
                  A | re.I | re.M)


def _link_domain(host: str) -> str | None:
    """'www.fast-club.xyz' -> 'fast-club.xyz'; None when it does not end like a web address (4.5, e.g)."""
    labels = host.split(".")
    for i in range(len(labels) - 1, 0, -1):
        tld = labels[i].split("-")[0].lower()
        if tld in TLDS and all(0 < len(x) <= 63 for x in labels[:i]):
            return domain_of(".".join([*labels[:i], tld]))
    return None


def _bare_symbols(text: str) -> list[str]:
    out: dict[str, None] = {}
    for sentence in SENTENCE_END.split(text):
        if not SHARE_CUE.search(sentence):
            continue
        shouting = not re.search(r"[a-z]", sentence)
        for m in BARE_SYMBOL.finditer(sentence):
            s = m.group(0)
            if 2 <= len(s) <= 20 and not s.isdigit() and s not in NEVER_SYMBOLS and not (shouting and s in WORD_SYMBOLS):
                out[s] = None
    return list(out)[:200]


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
    shares += [{"symbol": m.group(1), "exchange": "BSE"} for m in BSE_CODE.finditer(text)]
    shares += [{"symbol": m.group(1).upper(), "exchange": None} for m in SHARE_TAG.finditer(text)]
    shares += [{"symbol": m.group(1).upper(), "exchange": None} for m in SHARE_WORD.finditer(text)]
    seen, uniq = set(), []
    for s in shares:
        if s["symbol"] not in seen and not REG_NO.fullmatch(s["symbol"]):
            seen.add(s["symbol"])
            uniq.append(s)
    emails = _dedupe(m.group(0).lstrip(".+-").lower() for m in EMAIL.finditer(text))
    upis = _dedupe(m.group(0).lstrip(".-").lower() for m in UPI.finditer(text))
    email_domains = {e.split("@")[1] for e in emails}
    links = (_link_domain(m.group(1)) for m in HOST.finditer(text))
    domains = _dedupe(d for d in links if d not in email_domains)
    found = (" ".join(m.group(1).split()).strip(" .") for m in NAME.finditer(text))
    names = _dedupe((n for n in found if len(n) >= 3 and not REG_NO.search(n)), cap=3)
    return Claims(sebi_reg_nos=regs, adviser_names=names, shares=uniq[:5],
                  phones=_dedupe(re.sub(r"[\s\-]", "", m.group(0)) for m in PHONE.finditer(text)),
                  emails=emails, domains=domains, upi_ids=upis,
                  maybe_symbols=[s for s in _bare_symbols(text) if s not in seen], wording=find_wording(text))
