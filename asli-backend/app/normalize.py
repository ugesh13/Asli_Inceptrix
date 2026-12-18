"""Text normalisation shared by extraction, loading and matching."""
import re
import unicodedata

_ZERO_WIDTH = dict.fromkeys(map(ord, "\u200b\u200c\u200d\u2060\ufeff\u00ad"), None)
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_NAME_NOISE = re.compile(r"\b(mr|mrs|ms|dr|shri|smt|m/s|pvt|private|ltd|limited|llp|co|company|"
                         r"the|and|india|investment|advisers?|advisors?|research|analysts?|"
                         r"services|consultants?|consultancy)\b")


def clean_text(text: str, max_chars: int) -> str:
    """NFKC (folds look-alike full-width chars), strip zero-width and control characters."""
    t = unicodedata.normalize("NFKC", text).translate(_ZERO_WIDTH)
    t = _CONTROL.sub(" ", t)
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
    d = re.sub(r"\D", "", s or "")
    return d[-10:] if len(d) >= 10 else d


def domain_of(url_or_domain: str) -> str:
    d = (url_or_domain or "").strip().lower()
    d = re.sub(r"^[a-z]+://", "", d).split("/")[0].split("?")[0].split(":")[0]
    return d[4:] if d.startswith("www.") else d
