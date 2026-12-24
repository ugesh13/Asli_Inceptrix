/**
 * Phrases that are common in scam tips, found by fixed patterns. They are shown beside the result and
 * never change it. The patterns are those of asli-backend/app/wording.py, letter for letter:
 * test/rules.test.mjs compares the two files. Change both together.
 */

const MAX_PHRASES = 3; // per kind

// Short names used inside the patterns, as <NAME>.
const PARTS = {
  // one word in any script, with the space after it
  W: String.raw`(?:[^\s.,!?।:;]{1,14}\s+)`,
  // 40%, 15-20 %, 5 percent
  PCT: String.raw`(?<![\w.])(?:\d{1,3}\s?-\s?)?\d{1,4}(?:\.\d{1,2})?\s?(?:%|percent\b|per\s?cent\b)`,
  GAIN: String.raw`(?:returns?|profits?|gains?|income|earnings?|munafa)\b`,
  TIME: String.raw`(?:(?:in|within|every|per|each|a|this|next)\s+(?:(?:just|only|the|next)\s+){0,2}?(?:(?:\d{1,3}\s?(?:-\s?\d{1,3}\s?)?|(?:one|two|three|six|seven|ten|few)\s+))?(?:hours?|hrs?|days?|weeks?|months?|years?)|daily|weekly|monthly|yearly)\b`,
  GAIN_HI: String.raw`(?:मुनाफ\u093c?[ाे]|रिटर्न|लाभ|फ\u093c?ायद[ाे]|कमाई|प्रॉफ\u093c?िट)`,
  TIME_HI: String.raw`(?:(?:(?:हर|प्रति|इस|अगले|सिर्फ\u093c?|केवल)\s+)?(?:\d{1,3}\s+)?(?:दिनों|दिन|हफ\u093c?्ते|हफ\u093c?्तों|सप्ताह|महीने|महीनों|माह|साल)(?:\s+में)?|रोज\u093c?ाना|रोज\u093c?|मासिक|दैनिक|साप्ताहिक)`,
  SEBI_NO: String.raw`\b(?:SEBI\s+(?:reg\w{0,10}\.?\s+)?|reg(?:istration)?\.?\s+)(?:no\b\.?|numbers?\b|id\b|certificates?\b|details?\b|licen[cs]e\b|proof\b)`,
  SEBI_NO_HI: String.raw`(?:SEBI|सेबी)\s+(?:(?:पंजीकरण|रजिस्ट्रेशन)\s+)?(?:नंबर|संख्या)`,
  AFTER: String.raw`\bafter\s+(?:you\s+(?:join|pay)|joining|payment|paying|registration|sign\s?-?up)\b`,
  AFTER_HI: String.raw`(?:जुड\u093c?ने|जॉइन\s+करने|ज्वाइन\s+करने|भुगतान|पेमेंट)\s+के\s+बाद`,
};

// [kind, the one-line reason shown to the reader, patterns]
const KINDS = [
  ["guaranteed_returns", "Nobody can guarantee a return, and SEBI-registered advisers are not allowed to promise one.", [
    String.raw`\b(?:guarantee[ds]?|assured|sure[ \-]?shot|risk[ \-]?free|zero[ \-]risk|confirmed|pakka)\s+(?:(?:\d+\.\d+%?|[^\s.,!?।:;]{1,14})\s+){0,4}?<GAIN>`,
    String.raw`\b(?:returns?|profits?)\s+(?:(?:is|are)\s+)?(?:100\s?%\s+)?guaranteed\b`,
    String.raw`\bsure[ \-]?shot(?:\s+(?:tips?|calls?|stocks?|trades?))?\b`,
    String.raw`(?:पक्का|पक्के|पक्की|गारंटीड|निश्चित|गारंटी\s+वाला|गारंटी\s+के\s+साथ)\s+<W>{0,2}?<GAIN_HI>`,
    String.raw`<GAIN_HI>\s+की\s+(?:पक्की\s+|पूरी\s+)?गारंटी`,
  ]],
  ["return_in_time", "Nobody can fix in advance what an investment will earn in a set time.", [
    String.raw`<PCT>\s+<W>{0,2}?<GAIN>\s+<W>{0,1}?<TIME>`,
    String.raw`<PCT>\s+<TIME>\s+<W>{0,1}?<GAIN>`,
    String.raw`\b(?:(?:earn|get|make)\s+<W>{0,3}?|(?:returns?|profits?|gains?|income)\s+(?:(?:of|up\s?to|is)\s+){0,2}?)<PCT>\s+<W>{0,1}?<TIME>`,
    String.raw`\bdoubl(?:e|es|ed|ing)\s+<W>{0,1}?(?:money|capital|investment|amount)\s+<TIME>`,
    String.raw`\b(?:money|capital|investment)\s+doubles?d?\s+<TIME>`,
    String.raw`<TIME_HI>\s+<PCT>\s+<W>{0,2}?<GAIN_HI>`,
    String.raw`<PCT>\s+<W>{0,2}?<GAIN_HI>\s+<TIME_HI>`,
    String.raw`<PCT>\s+<TIME_HI>\s+<GAIN_HI>`,
    String.raw`<TIME_HI>\s+पैसा\s+(?:डबल|दोगुना)`,
  ]],
  ["paid_group", "Scam tips are often passed around in paid or VIP groups. Paying for a tip doesn't make it true.", [
    String.raw`\b(?:VIP|premium|elite)\s+<W>{0,2}?(?:group|channel|community|club|telegram|whats\s?app|membership)\b`,
    String.raw`\b(?:paid|exclusive)\s+(?:(?:telegram|whats\s?app|tips?|trading|stock)\s+)?(?:group|channel|community|club|membership)\b`,
    String.raw`(?:\bVIP|वीआईपी|प्रीमियम|पेड)\s+<W>{0,1}?(?:ग्रुप|चैनल|टेलीग्राम|व्हाट्सएप|व्हाट्सऐप|समूह|क्लब)`,
  ]],
  ["joining_fee", "Asking for money before you can join is a common way to take it and disappear.", [
    String.raw`\b(?:joining|registration|membership|entry|activation|enrol?lment)\s+(?:fees?|charges?|amount)\b`,
    String.raw`\bpay(?:ing)?\b(?:rs\.|[^.!?।\n]){0,40}?\bto\s+(?:join|enter|get\s+added|get\s+access|become\s+a\s+member)\b`,
    String.raw`\bjoin(?:ing)?\b(?:rs\.|[^.!?।]){0,60}?\bpay\b(?!\s+(?:off|attention|you)\b)(?:\s+(?:to|via|by|on|through)\s+(?:this\s+)?(?:upi|g\s?pay|paytm|phone\s?pe)\b|\s+(?:rs\.?\s?|₹\s?)?\d[\d,]*)?`,
    String.raw`(?:जॉइनिंग|ज्वाइनिंग|रजिस्ट्रेशन|पंजीकरण|सदस्यता|मेंबरशिप|एंट्री)\s+(?:फ\u093c?ीस|शुल्क|चार्ज)`,
    String.raw`जुड\u093c?ने\s+के\s+लिए\s+<W>{0,4}?(?:भेजें|भेजिए|दें|दीजिए|भुगतान\s+करें)`,
  ]],
  ["urgency", "Pressure to act now is there to stop you from checking.", [
    String.raw`\b(?:only|just|last)\s+(?:\d{1,3}|few)\s+(?:seats?|slots?|spots?)(?:\s+(?:left|remaining))?\b`,
    String.raw`\b\d{1,3}\s+(?:seats?|slots?|spots?)\s+(?:left|remaining|only)\b`,
    String.raw`\b(?:only|just)\s+(?:\d{1,3}|few)\s+(?:hours?|hrs?|minutes?|mins?|days?)\s+(?:left|remaining)\b`,
    String.raw`\b(?:hurry(?:\s+up)?|act\s+(?:now|fast|immediately)|(?:join|pay|invest|register)\s+(?:now|today|immediately|fast)|limited\s+(?:seats?|slots?|time|period|offer)(?:\s+offer)?|last\s+chance|don['’]?t\s+miss(?:\s+(?:out|this))?|offer\s+(?:ends?|closes?|expires?)(?:\s+(?:today|tonight|soon))?|before\s+it['’]?s\s+too\s+late)\b`,
    String.raw`\bclosing\s+(?:today|tonight|soon|(?:at|by)\s+\d{1,2}(?::\d{2})?\s?(?:am|pm))\b`,
    String.raw`(?:सिर्फ\u093c?|केवल|बस|आख\u093c?िरी)\s+(?:\d{1,3}\s+)?(?:सीटें|सीट|जगह|स्लॉट)`,
    String.raw`जल्दी\s+(?:करें|करो|कीजिए)|आख\u093c?िरी\s+मौक\u093c?ा|सीमित\s+(?:सीटें|सीट|समय)|(?:अभी|आज\s+ही|तुरंत)\s+(?:जुड\u093c?ें|जॉइन|ज्वाइन|भेजें|पैसे)|\d{1,2}\s+बजे\s+(?:तक\s+)?बंद`,
  ]],
  ["number_after_joining", "A registered adviser can give you their SEBI number before you pay or join. Ask for it first.", [
    String.raw`<SEBI_NO>[^.!?।\n]{0,40}?<AFTER>`,
    String.raw`<AFTER>[^.!?।\n]{0,40}?<SEBI_NO>`,
    String.raw`<SEBI_NO_HI>\s+<W>{0,4}?<AFTER_HI>`,
    String.raw`<AFTER_HI>\s+<W>{0,4}?<SEBI_NO_HI>`,
  ]],
  ["otp_or_screen_share", "Never share an OTP or your screen: it can let someone take money from your account.", [
    String.raw`\b(?:share|send|tell|give|forward|read\s+out)\b[^.!?।\n]{0,25}?\b(?:otp|one[ \-]time\s+password|upi\s+pin)\b`,
    String.raw`\botp\s+(?:share|send|bhej\w{0,4}|bata\w{0,4})\b`,
    String.raw`\b(?:any\s?desk|team\s?viewer|quick\s?support|rust\s?desk)\b`,
    String.raw`\bscreen[ \-]?shar(?:e|ing)\b`,
    String.raw`\bshar(?:e|ing)\s+(?:(?:your|ur|the|mobile|phone)\s+){0,2}?screen\b(?!\s?shot)`,
    String.raw`(?:\bOTP|ओटीपी)\s+<W>{0,3}?(?:बताएं|बताइए|बताओ|भेजें|भेजिए|भेजो|दें|शेयर\s+करें|साझा\s+करें)`,
    String.raw`स्क्रीन\s+(?:शेयर|साझा)\s+(?:करें|करो|कीजिए)`,
  ]],
];

// "SEBI never allows guaranteed returns", "Do not share your OTP": good advice, not a warning sign.
const NOT_BEFORE = String.raw`\b(?:not|never|cannot|can['’]?t|don['’]?t|doesn['’]?t|won['’]?t|nobody|no\s+one|avoid|beware)\b(?!\s+(?:miss|wait|worry|delay|lose|be\s+late))|\bno\s*$`;
const NOT_INSIDE = String.raw`\b(?:not|never|don['’]?t|no\s+need|no\s+fees?|no\s+charges?|nahi|mat|na)\b(?!\s+miss)|(?:^|\s)(?:न|ना|नहीं|मत)(?=\s|$)`;
const NOT_AFTER = String.raw`^\s*(?:(?:is|are|was|were)\s+(?:an?\s+)?(?:illegal|not|never|banned|scams?|frauds?|fake)\b|(?:na|mat|nahi)\b|(?:न|ना|नहीं|मत)(?=\s|$))`;
const CLAUSE_END = String.raw`[.!?।\n,;:]`;

const expand = (p) => p.replace(/<([A-Z_]+)>/g, (_, name) => PARTS[name]);
const compile = (p, flags = "i") => new RegExp(expand(expand(p)), flags);
const FIND = KINDS.map(([kind, reason, patterns]) => [kind, reason, patterns.map((p) => compile(p, "gi"))]);
const [BEFORE, INSIDE, AFTER, CLAUSE] = [NOT_BEFORE, NOT_INSIDE, NOT_AFTER, CLAUSE_END].map((p) => compile(p));

const denied = (text, start, end) =>
  BEFORE.test(text.slice(Math.max(0, start - 40), start).split(CLAUSE).at(-1)) || INSIDE.test(text.slice(start, end)) || AFTER.test(text.slice(end, end + 30));

/** `text` is already cleaned. One entry per kind, with the phrases exactly as they stand in the message. */
export function findWording(text) {
  return FIND.flatMap(([kind, reason, patterns]) => {
    const spans = [];
    for (const p of patterns) {
      for (const m of text.matchAll(p)) {
        const start = m.index, end = start + m[0].length;
        if (spans.every(([a, b]) => end <= a || start >= b) && !denied(text, start, end)) spans.push([start, end]);
      }
    }
    const phrases = new Map();
    for (const [start, end] of spans.sort((x, y) => x[0] - y[0])) {
      const phrase = text.slice(start, end).trim().split(/\s+/).join(" ");
      if (!phrases.has(phrase.toLowerCase())) phrases.set(phrase.toLowerCase(), phrase);
    }
    return phrases.size ? [{ kind, phrases: [...phrases.values()].slice(0, MAX_PHRASES), reason }] : [];
  });
}
