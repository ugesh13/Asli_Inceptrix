"""Text normalisation shared by extraction, loading and matching.

asli-cf-worker/rules.js mirrors this file. tests/engine/golden.json fails if they drift apart.
"""
import re
import unicodedata

# Characters that print nothing but split a number or name in two: soft hyphen, zero-width
# characters, and the marks that change reading direction.
_INVISIBLE = dict.fromkeys(
    [0x00AD, 0x061C, 0x180E, 0xFEFF, *range(0x200B, 0x2010), *range(0x202A, 0x202F),
     *range(0x2060, 0x2065), *range(0x2066, 0x206A)], None)
# Digits typed on an Indian-language keyboard (Hindi, Bengali, Punjabi, Gujarati, Odia, Tamil,
# Telugu, Kannada, Malayalam) read as 0-9.
_INDIC_DIGITS = {zero + d: str(d)
                 for zero in (0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66)
                 for d in range(10)}
_LINE_BREAK = re.compile("\r\n|[\r\x0b\x0c\x85\u2028\u2029]")
_CONTROL = re.compile(r"[\x00-\x09\x0e-\x1f\x7f-\x9f\u1680]")
_NAME_NOISE = re.compile(r"\b(mr|mrs|ms|dr|shri|smt|pvt|private|ltd|limited|llp|co|company|"
                         r"the|and|india|investment|advisers?|advisors?|research|analysts?|"
                         r"services|consultants?|consultancy)\b")


def clean_text(text: str, max_chars: int) -> str:
    """NFKC (folds look-alike full-width characters), then drop what a reader can't see."""
    t = unicodedata.normalize("NFKC", text).translate(_INVISIBLE)
    t = _CONTROL.sub(" ", _LINE_BREAK.sub("\n", t)).translate(_INDIC_DIGITS)
    return t[:max_chars]


def norm_name(name: str) -> str:
    n = unicodedata.normalize("NFKC", name).lower().replace("&", " and ")
    n = re.sub(r"[^a-z0-9 ]+", " ", n)
    return " ".join(n.split())


def name_tokens(name: str) -> set[str]:
    return {t for t in _NAME_NOISE.sub(" ", norm_name(name)).split() if len(t) > 1}


def names_match(a: str, b: str) -> bool:
    """Conservative: equal after normalising, or one's distinctive words contain the other's (>=2 words)."""
    if norm_name(a) == norm_name(b):
        return True
    ta, tb = name_tokens(a), name_tokens(b)
    if not ta or not tb:
        return False
    small, big = (ta, tb) if len(ta) <= len(tb) else (tb, ta)
    return len(small) >= 2 and small <= big


def digits(s: str) -> str:
    d = re.sub(r"[^0-9]", "", s or "")
    return d[-10:] if len(d) >= 10 else d


def domain_of(url_or_domain: str) -> str:
    d = (url_or_domain or "").strip().lower()
    d = re.sub(r"^[a-z]+://", "", d).split("/")[0].split("?")[0].split(":")[0]
    return d[4:] if d.startswith("www.") else d
