"""Phrases that are common in scam tips, found by fixed patterns.

They are shown beside the result and never change it: the verdict only compares claims with records.
A message without any of these phrases can still be a scam.

asli-cf-worker/wording.js holds the same patterns, letter for letter; its tests compare the two files.
Patterns are written so that they also mean the same in JavaScript: re.ASCII here, no named groups.
"""
import re

MAX_PHRASES = 3  # per kind

# Short names used inside the patterns, as <NAME>.
PARTS = {
    # one word in any script, with the space after it
    "W": r"(?:[^\s.,!?।:;]{1,14}\s+)",
    # 40%, 15-20 %, 5 percent
    "PCT": r"(?<![\w.])(?:\d{1,3}\s?-\s?)?\d{1,4}(?:\.\d{1,2})?\s?(?:%|percent\b|per\s?cent\b)",
    "GAIN": r"(?:returns?|profits?|gains?|income|earnings?|munafa)\b",
    "TIME": r"(?:(?:in|within|every|per|each|a|this|next)\s+(?:(?:just|only|the|next)\s+){0,2}?(?:(?:\d{1,3}\s?(?:-\s?\d{1,3}\s?)?|(?:one|two|three|six|seven|ten|few)\s+))?(?:hours?|hrs?|days?|weeks?|months?|years?)|daily|weekly|monthly|yearly)\b",
    "GAIN_HI": r"(?:मुनाफ\u093c?[ाे]|रिटर्न|लाभ|फ\u093c?ायद[ाे]|कमाई|प्रॉफ\u093c?िट)",
    "TIME_HI": r"(?:(?:(?:हर|प्रति|इस|अगले|सिर्फ\u093c?|केवल)\s+)?(?:\d{1,3}\s+)?(?:दिनों|दिन|हफ\u093c?्ते|हफ\u093c?्तों|सप्ताह|महीने|महीनों|माह|साल)(?:\s+में)?|रोज\u093c?ाना|रोज\u093c?|मासिक|दैनिक|साप्ताहिक)",
    "SEBI_NO": r"\b(?:SEBI\s+(?:reg\w{0,10}\.?\s+)?|reg(?:istration)?\.?\s+)(?:no\b\.?|numbers?\b|id\b|certificates?\b|details?\b|licen[cs]e\b|proof\b)",
    "SEBI_NO_HI": r"(?:SEBI|सेबी)\s+(?:(?:पंजीकरण|रजिस्ट्रेशन)\s+)?(?:नंबर|संख्या)",
    "AFTER": r"\bafter\s+(?:you\s+(?:join|pay)|joining|payment|paying|registration|sign\s?-?up)\b",
    "AFTER_HI": r"(?:जुड\u093c?ने|जॉइन\s+करने|ज्वाइन\s+करने|भुगतान|पेमेंट)\s+के\s+बाद",
}

# (kind, the one-line reason shown to the reader, patterns)
KINDS = [
    ("guaranteed_returns", "Nobody can guarantee a return, and SEBI-registered advisers are not allowed to promise one.", [
        r"\b(?:guarantee[ds]?|assured|sure[ \-]?shot|risk[ \-]?free|zero[ \-]risk|confirmed|pakka)\s+(?:(?:\d+\.\d+%?|[^\s.,!?।:;]{1,14})\s+){0,4}?<GAIN>",
        r"\b(?:returns?|profits?)\s+(?:(?:is|are)\s+)?(?:100\s?%\s+)?guaranteed\b",
        r"\bsure[ \-]?shot(?:\s+(?:tips?|calls?|stocks?|trades?))?\b",
        r"(?:पक्का|पक्के|पक्की|गारंटीड|निश्चित|गारंटी\s+वाला|गारंटी\s+के\s+साथ)\s+<W>{0,2}?<GAIN_HI>",
        r"<GAIN_HI>\s+की\s+(?:पक्की\s+|पूरी\s+)?गारंटी",
    ]),
    ("return_in_time", "Nobody can fix in advance what an investment will earn in a set time.", [
        r"<PCT>\s+<W>{0,2}?<GAIN>\s+<W>{0,1}?<TIME>",
        r"<PCT>\s+<TIME>\s+<W>{0,1}?<GAIN>",
        r"\b(?:(?:earn|get|make)\s+<W>{0,3}?|(?:returns?|profits?|gains?|income)\s+(?:(?:of|up\s?to|is)\s+){0,2}?)<PCT>\s+<W>{0,1}?<TIME>",
        r"\bdoubl(?:e|es|ed|ing)\s+<W>{0,1}?(?:money|capital|investment|amount)\s+<TIME>",
        r"\b(?:money|capital|investment)\s+doubles?d?\s+<TIME>",
        r"<TIME_HI>\s+<PCT>\s+<W>{0,2}?<GAIN_HI>",
        r"<PCT>\s+<W>{0,2}?<GAIN_HI>\s+<TIME_HI>",
        r"<PCT>\s+<TIME_HI>\s+<GAIN_HI>",
        r"<TIME_HI>\s+पैसा\s+(?:डबल|दोगुना)",
    ]),
    ("paid_group", "Scam tips are often passed around in paid or VIP groups. Paying for a tip doesn't make it true.", [
        r"\b(?:VIP|premium|elite)\s+<W>{0,2}?(?:group|channel|community|club|telegram|whats\s?app|membership)\b",
        r"\b(?:paid|exclusive)\s+(?:(?:telegram|whats\s?app|tips?|trading|stock)\s+)?(?:group|channel|community|club|membership)\b",
        r"(?:\bVIP|वीआईपी|प्रीमियम|पेड)\s+<W>{0,1}?(?:ग्रुप|चैनल|टेलीग्राम|व्हाट्सएप|व्हाट्सऐप|समूह|क्लब)",
    ]),
    ("joining_fee", "Asking for money before you can join is a common way to take it and disappear.", [
        r"\b(?:joining|registration|membership|entry|activation|enrol?lment)\s+(?:fees?|charges?|amount)\b",
        r"\bpay(?:ing)?\b(?:rs\.|[^.!?।\n]){0,40}?\bto\s+(?:join|enter|get\s+added|get\s+access|become\s+a\s+member)\b",
        r"\bjoin(?:ing)?\b(?:rs\.|[^.!?।]){0,60}?\bpay\b(?!\s+(?:off|attention|you)\b)(?:\s+(?:to|via|by|on|through)\s+(?:this\s+)?(?:upi|g\s?pay|paytm|phone\s?pe)\b|\s+(?:rs\.?\s?|₹\s?)?\d[\d,]*)?",
        r"(?:जॉइनिंग|ज्वाइनिंग|रजिस्ट्रेशन|पंजीकरण|सदस्यता|मेंबरशिप|एंट्री)\s+(?:फ\u093c?ीस|शुल्क|चार्ज)",
        r"जुड\u093c?ने\s+के\s+लिए\s+<W>{0,4}?(?:भेजें|भेजिए|दें|दीजिए|भुगतान\s+करें)",
    ]),
    ("urgency", "Pressure to act now is there to stop you from checking.", [
        r"\b(?:only|just|last)\s+(?:\d{1,3}|few)\s+(?:seats?|slots?|spots?)(?:\s+(?:left|remaining))?\b",
        r"\b\d{1,3}\s+(?:seats?|slots?|spots?)\s+(?:left|remaining|only)\b",
        r"\b(?:only|just)\s+(?:\d{1,3}|few)\s+(?:hours?|hrs?|minutes?|mins?|days?)\s+(?:left|remaining)\b",
        r"\b(?:hurry(?:\s+up)?|act\s+(?:now|fast|immediately)|(?:join|pay|invest|register)\s+(?:now|today|immediately|fast)|limited\s+(?:seats?|slots?|time|period|offer)(?:\s+offer)?|last\s+chance|don['’]?t\s+miss(?:\s+(?:out|this))?|offer\s+(?:ends?|closes?|expires?)(?:\s+(?:today|tonight|soon))?|before\s+it['’]?s\s+too\s+late)\b",
        r"\bclosing\s+(?:today|tonight|soon|(?:at|by)\s+\d{1,2}(?::\d{2})?\s?(?:am|pm))\b",
        r"(?:सिर्फ\u093c?|केवल|बस|आख\u093c?िरी)\s+(?:\d{1,3}\s+)?(?:सीटें|सीट|जगह|स्लॉट)",
        r"जल्दी\s+(?:करें|करो|कीजिए)|आख\u093c?िरी\s+मौक\u093c?ा|सीमित\s+(?:सीटें|सीट|समय)|(?:अभी|आज\s+ही|तुरंत)\s+(?:जुड\u093c?ें|जॉइन|ज्वाइन|भेजें|पैसे)|\d{1,2}\s+बजे\s+(?:तक\s+)?बंद",
    ]),
    ("number_after_joining", "A registered adviser can give you their SEBI number before you pay or join. Ask for it first.", [
        r"<SEBI_NO>[^.!?।\n]{0,40}?<AFTER>",
        r"<AFTER>[^.!?।\n]{0,40}?<SEBI_NO>",
        r"<SEBI_NO_HI>\s+<W>{0,4}?<AFTER_HI>",
        r"<AFTER_HI>\s+<W>{0,4}?<SEBI_NO_HI>",
    ]),
    ("otp_or_screen_share", "Never share an OTP or your screen: it can let someone take money from your account.", [
        r"\b(?:share|send|tell|give|forward|read\s+out)\b[^.!?।\n]{0,25}?\b(?:otp|one[ \-]time\s+password|upi\s+pin)\b",
        r"\botp\s+(?:share|send|bhej\w{0,4}|bata\w{0,4})\b",
        r"\b(?:any\s?desk|team\s?viewer|quick\s?support|rust\s?desk)\b",
        r"\bscreen[ \-]?shar(?:e|ing)\b",
        r"\bshar(?:e|ing)\s+(?:(?:your|ur|the|mobile|phone)\s+){0,2}?screen\b(?!\s?shot)",
        r"(?:\bOTP|ओटीपी)\s+<W>{0,3}?(?:बताएं|बताइए|बताओ|भेजें|भेजिए|भेजो|दें|शेयर\s+करें|साझा\s+करें)",
        r"स्क्रीन\s+(?:शेयर|साझा)\s+(?:करें|करो|कीजिए)",
    ]),
]

# "SEBI never allows guaranteed returns", "Do not share your OTP": good advice, not a warning sign.
NOT_BEFORE = r"\b(?:not|never|cannot|can['’]?t|don['’]?t|doesn['’]?t|won['’]?t|nobody|no\s+one|avoid|beware)\b(?!\s+(?:miss|wait|worry|delay|lose|be\s+late))|\bno\s*$"
NOT_INSIDE = r"\b(?:not|never|don['’]?t|no\s+need|no\s+fees?|no\s+charges?|nahi|mat|na)\b(?!\s+miss)|(?:^|\s)(?:न|ना|नहीं|मत)(?=\s|$)"
NOT_AFTER = r"^\s*(?:(?:is|are|was|were)\s+(?:an?\s+)?(?:illegal|not|never|banned|scams?|frauds?|fake)\b|(?:na|mat|nahi)\b|(?:न|ना|नहीं|मत)(?=\s|$))"
CLAUSE_END = r"[.!?।\n,;:]"


def _compile(pattern: str) -> re.Pattern:
    for _ in range(2):
        pattern = re.sub(r"<([A-Z_]+)>", lambda m: PARTS[m.group(1)], pattern)
    return re.compile(pattern, re.I | re.A)


_KINDS = [(kind, reason, [_compile(p) for p in patterns]) for kind, reason, patterns in KINDS]
_BEFORE, _INSIDE, _AFTER, _CLAUSE = (_compile(p) for p in (NOT_BEFORE, NOT_INSIDE, NOT_AFTER, CLAUSE_END))


def _denied(text: str, start: int, end: int) -> bool:
    clause = _CLAUSE.split(text[max(0, start - 40):start])[-1]
    return bool(_BEFORE.search(clause) or _INSIDE.search(text[start:end]) or _AFTER.search(text[end:end + 30]))


def find_wording(text: str) -> list[dict]:
    """`text` is already cleaned. One entry per kind, with the phrases exactly as they stand in the message."""
    out = []
    for kind, reason, patterns in _KINDS:
        spans: list[tuple[int, int]] = []
        for p in patterns:
            for m in p.finditer(text):
                start, end = m.span()
                if all(end <= a or start >= b for a, b in spans) and not _denied(text, start, end):
                    spans.append((start, end))
        phrases: dict[str, str] = {}
        for start, end in sorted(spans):
            phrase = " ".join(text[start:end].split())
            phrases.setdefault(phrase.lower(), phrase)
        if phrases:
            out.append({"kind": kind, "phrases": list(phrases.values())[:MAX_PHRASES], "reason": reason})
    return out
