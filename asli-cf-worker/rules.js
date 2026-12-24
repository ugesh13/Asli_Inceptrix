/**
 * The rule engine for the Cloudflare site: the same rules, in the same words, as
 * asli-backend/app/{normalize,extract,verdict}.py.
 *
 * Fixed rules decide. "Records match" needs real data that is recent; sample, old or missing data
 * can only give "Can't confirm". This file has no network, storage or clock of its own: the lists
 * and today's date are passed in, so every rule can be tested.
 *
 * Change a rule or a sentence in both engines together. test/rules.test.mjs compares this one with
 * asli-backend/tests/engine/golden.json and fails if they differ.
 */

import { findWording } from "./wording.js";

export const MAX_TEXT_CHARS = 4000;
export const MAX_DATA_AGE_DAYS = 14;

const DISCLAIMER =
  "Asli compares claims with copies of official lists. 'Records match' is not a safety guarantee: scammers copy real registration numbers. A warning is a sign to stop and check, not proof of fraud. This is not legal or investment advice. If you have lost money, call 1930 or report at cybercrime.gov.in.";
const LIMIT_SEBI =
  "A registered number only shows that someone with this number is registered. It does not show that this message really comes from them.";
const LIMIT_SHARE = "A listed share shows the share exists. It does not make this offer real or safe.";
const LIMIT_CONTACT = "Advisers can have more than one number; this is a warning sign, not proof.";
const LIMIT_NAME = "Without a registration number we cannot tie a name to one register entry.";
const WORDING_LABEL = "Warning signs in the wording"; // shown instead of the label below when there are any
const VERDICT_LABEL = { records_match: "Records match", warning_sign: "Warning sign", cant_confirm: "Can't confirm" };
const CONTACT_KIND = { phone: "phone number", email: "email address", website: "website" };
/** An empty status is normal: SEBI's public pages list only registered firms and show no status. */
const ACTIVE_STATUS = new Set(["", "active", "registered", "valid"]);
const NOT_ACTIVE_WORDS = ["cancel", "suspend", "surrender", "revoke", "expire", "lapse", "barred", "inactive", "not active"];
const FUND = /BEES$|ETF/; // NIFTYBEES, CPSEETF: on NSE, but not in its list of shares
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---------- text ----------

/** Characters that print nothing but split a number or name in two. */
const INVISIBLE = /[\u00ad\u061c\u180e\ufeff\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069]/g;
const LINE_BREAK = /\r\n|[\r\x0b\x0c\x85\u2028\u2029]/g;
const CONTROL = /[\x00-\x09\x0e-\x1f\x7f-\x9f\u1680]/g;
/** 0-9 as typed on Hindi, Bengali, Punjabi, Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam keyboards. */
const INDIC_ZERO = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
const INDIC_DIGIT = new RegExp(`[${INDIC_ZERO.map((z) => `${String.fromCharCode(z)}-${String.fromCharCode(z + 9)}`).join("")}]`, "g");
const toAsciiDigit = (c) => {
  const code = c.charCodeAt(0);
  return String(code - INDIC_ZERO.find((z) => code >= z && code <= z + 9));
};

export function cleanText(raw, max = MAX_TEXT_CHARS) {
  const t = raw.normalize("NFKC").replace(INVISIBLE, "").replace(LINE_BREAK, "\n").replace(CONTROL, " ").replace(INDIC_DIGIT, toAsciiDigit);
  return t.length > max ? Array.from(t).slice(0, max).join("") : t;
}

const NAME_NOISE =
  /\b(mr|mrs|ms|dr|shri|smt|pvt|private|ltd|limited|llp|co|company|the|and|india|investment|advisers?|advisors?|research|analysts?|services|consultants?|consultancy)\b/g;
const normName = (s) => s.normalize("NFKC").toLowerCase().replaceAll("&", " and ").replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(Boolean).join(" ");
const nameTokens = (s) => new Set(normName(s).replace(NAME_NOISE, " ").split(" ").filter((t) => t.length > 1));

/** Careful on purpose: equal, or one name's distinctive words contain all of the other's (two or more). */
export function namesMatch(a, b) {
  if (normName(a) === normName(b)) return true;
  const [small, big] = [nameTokens(a), nameTokens(b)].sort((x, y) => x.size - y.size);
  return small.size >= 2 && [...small].every((t) => big.has(t));
}

const digits = (s) => {
  const d = (s || "").replace(/[^0-9]/g, "");
  return d.length >= 10 ? d.slice(-10) : d;
};
const domainOf = (s) => {
  const d = (s || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split("/")[0].split("?")[0].split(":")[0];
  return d.startsWith("www.") ? d.slice(4) : d;
};

// ---------- what the message claims ----------

const REG_NO = /\b(IN[A-Z])[\s\-]?(\d{9})\b/gi;
const SHARE_EXCH = /\b(NSE|BSE)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b/g;
/** BSE lists shares under six-digit numbers starting with 5: "BSE: 500325", "BSE scrip code 500325". */
const BSE_CODE = /\bBSE(?:\s(?:scrip\s)?code)?\s{0,3}[:\-]?\s{0,3}(5\d{5})\b/gi;
const SHARE_TAG = /(?:^|\s)[#$]([A-Z][A-Z0-9]{2,19})\b/g;
const SHARE_WORD = /\b(?:symbol|stock|share|scrip)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b/gi;
/**
 * A symbol with nothing in front of it ("Buy INFY and TCS now") counts only in capitals, in a sentence with one of
 * these words, and when it is on NSE's list: decide() drops the rest.
 */
const SHARE_CUE = /\b(?:buy|buying|sell|selling|hold|accumulate|stocks?|shares?|scrips?|symbols?|targets?|tgt|cmp|stop\s?loss|intraday|invest|investing)\b(?!\s+(?:your|this|with|it)\b)|खरीद|बेच|शेयर|स्टॉक|टारगेट|लक्ष्य/i;
const SENTENCE_END = /[!?।]|\.(?=\s|$)|\n\s*\n/;
const BARE_SYMBOL = /(?<![\w&@.\-\/#$])[A-Z0-9]+(?:[&\-][A-Z0-9]+)*(?![\w&@\-\/]|\.\w)/g;
const NEVER_SYMBOLS = new Set("BUY SELL SEBI UPI OTP KYC NSE BSE MCX SIP IPO VIP".split(" "));
/** On NSE's list, but also words people shout. They count only when the sentence isn't all in capitals. */
const WORD_SYMBOLS = new Set(
  "ACCURACY ACE ADVANCE ALLTIME AMBER APEX BANG BETA BI CLEAN CREST CROWN CUB CUPID DEEP DOLLAR ELEVATE EMPOWER ETERNAL FACT FLAIR FOCUS FUSION GATEWAY GERMAN GLOBAL GLOBE GOODLUCK HITECH IDEA KNACK LANDMARK LOVABLE MARATHON MARINE OIL PAKKA PAR POWERICA PREMIER PRESTIGE PRIORITY RACE RAIN RAINBOW RELIABLE RETAIL ROUTE SAB SAFARI SMT SPECTRUM STAR SUNSHINE SUPREME TAKE TI TOTAL VITAL WEALTH WHEELS".split(" "),
);
const PHONE = /(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)/g;
// Each pattern below may only start where a word starts (the lookbehind), so text such as "a.a.a.a..."
// is read once, not once per letter: a free Worker has about 10 ms per request.
const EMAIL = /(?<![\w.+\-])[\w.+\-]{1,64}@[\w\-]{1,63}(?:\.[\w\-]{1,63})+\b/g;
/** A UPI ID has no dot after the "@" (that makes it an email address), but a full stop may follow it. */
const UPI = /(?<![\w.\-])[\w.\-]{2,64}@(?!gmail|yahoo|outlook|hotmail)[a-z]{2,20}(?![\w\-]|\.\w)/gi;
const HOST = /(?<![\w.\-])([a-z0-9\-]+(?:\.[a-z0-9\-]+)+)(?:\/\S*)?/gi;
const TLDS = new Set("com in net org co io app xyz info biz online site top live pro me ly link club vip".split(" "));
const NAME =
  /(?:SEBI[\s\-]*registered\s+)?(?:investment\s+)?(?:adviser|advisor|analyst|RA|IA|research\s+analyst|name)\s*[:\-]\s*([A-Z][A-Za-z.&' ]{2,60}?)(?=\s*(?:[,|\n(]|reg|SEBI|IN[A-Z]\s?\d|$))/gim;
const HAS_REG_NO = new RegExp(REG_NO.source, "i");
const IS_REG_NO = new RegExp(`^(?:${REG_NO.source})$`, "i");

const unique = (items, cap = 5) => [...new Set(items.filter(Boolean))].slice(0, cap);
const all = (re, text, pick = (m) => m[0]) => Array.from(text.matchAll(re), pick);

/** "www.fast-club.xyz" -> "fast-club.xyz"; null when it does not end like a web address (4.5, e.g). */
function linkDomain(host) {
  const labels = host.split(".");
  for (let i = labels.length - 1; i > 0; i--) {
    const tld = labels[i].split("-")[0].toLowerCase();
    if (TLDS.has(tld) && labels.slice(0, i).every((x) => x.length && x.length <= 63)) return domainOf([...labels.slice(0, i), tld].join("."));
  }
  return null;
}

function bareSymbols(text) {
  const out = new Set();
  for (const sentence of text.split(SENTENCE_END)) {
    if (!SHARE_CUE.test(sentence)) continue;
    const shouting = !/[a-z]/.test(sentence);
    for (const [s] of sentence.matchAll(BARE_SYMBOL)) {
      if (s.length >= 2 && s.length <= 20 && !/^\d+$/.test(s) && !NEVER_SYMBOLS.has(s) && !(shouting && WORD_SYMBOLS.has(s))) out.add(s);
    }
  }
  return [...out].slice(0, 200);
}

export function extractClaims(raw) {
  const text = cleanText(raw);
  const shares = new Map();
  const found = [
    ...all(SHARE_EXCH, text, (m) => [m[2], m[1]]),
    ...all(BSE_CODE, text, (m) => [m[1], "BSE"]),
    ...all(SHARE_TAG, text, (m) => [m[1], null]),
    ...all(SHARE_WORD, text, (m) => [m[1], null]),
  ];
  for (const [symbol, exchange] of found) {
    const s = symbol.toUpperCase();
    if (!shares.has(s) && !IS_REG_NO.test(s)) shares.set(s, { symbol: s, exchange });
  }
  const emails = unique(all(EMAIL, text, (m) => m[0].replace(/^[.+\-]+/, "").toLowerCase()));
  const emailDomains = new Set(emails.map((e) => e.split("@")[1]));
  return {
    sebi_reg_nos: unique(all(REG_NO, text, (m) => m[1].toUpperCase() + m[2])),
    adviser_names: unique(
      all(NAME, text, (m) => m[1].split(/\s+/).join(" ").replace(/^[ .]+|[ .]+$/g, "")).filter((n) => n.length >= 3 && !HAS_REG_NO.test(n)),
      3,
    ),
    shares: [...shares.values()].slice(0, 5),
    phones: unique(all(PHONE, text, (m) => m[0].replace(/[\s\-]/g, ""))),
    emails,
    domains: unique(all(HOST, text, (m) => linkDomain(m[1])).filter((d) => !emailDomains.has(d))),
    upi_ids: unique(all(UPI, text, (m) => m[0].replace(/^[.\-]+/, "").toLowerCase())),
    maybe_symbols: bareSymbols(text).filter((s) => !shares.has(s)),
    wording: findWording(text),
  };
}

// ---------- the lists ----------

const DAY_MS = 86_400_000;
const isIsoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !Number.isNaN(Date.parse(s));
/** Days since the copy was made, counted in whole calendar days. `today` is "YYYY-MM-DD". */
const ageDays = (asOf, today) => Math.round((Date.parse(today) - Date.parse(asOf)) / DAY_MS);
const day = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/**
 * data: { sebi: [row], sebi_as_of, sebi_is_sample, nse: { SYMBOL: [name, series, isin, listed] }, nse_as_of, nse_is_sample }
 * A list that is absent is treated as "not loaded": nothing can be confirmed or flagged from it.
 */
export function openLists(data) {
  const sebi = data.sebi?.length
    ? { as_of: data.sebi_as_of, is_sample: data.sebi_is_sample, count: data.sebi.length, byReg: new Map(data.sebi.map((r) => [r.reg_no, r])), rows: data.sebi }
    : null;
  const nse = data.nse && Object.keys(data.nse).length
    ? { as_of: data.nse_as_of, is_sample: data.nse_is_sample, count: Object.keys(data.nse).length, bySymbol: new Map(Object.entries(data.nse)) }
    : null;
  return { sebi, nse };
}

export const isFresh = (list, today) => ageDays(list.as_of, today) <= MAX_DATA_AGE_DAYS;

/** What /health and /v1/sources say about one list. */
export function describeList(list, url, today) {
  if (!list) return { loaded: false, kind: "stale", record_count: 0, url };
  const stale = !isFresh(list, today);
  return {
    loaded: true,
    kind: list.is_sample ? "sample" : stale ? "stale" : "official",
    as_of: list.as_of,
    is_sample_data: list.is_sample,
    records: list.count,
    record_count: list.count,
    stale,
    url,
  };
}

// ---------- rules ----------

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const join = (words) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);
const evidence = (source, list, record = null) => ({ source, dataset_as_of: list.as_of, is_sample_data: list.is_sample, record });

/** What a match is worth beside warning signs in the wording. Says "real" only when every share, or number, matched. */
function realBut(results) {
  for (const [kind, one, more] of [["listed_share", "The share is", "The shares are"], ["sebi_registration", "The registration is", "The registrations are"]]) {
    const found = results.filter((r) => r.claim_type === kind);
    if (found.length && found.every((r) => r.outcome === "match")) return `${found.length === 1 ? one : more} real, but that doesn't make this offer safe.`;
  }
  return null;
}

export function decide(claims, { sebi, nse }, today) {
  /** in_message: what the message says, value by value, so the page can mark it. Never stored. */
  const result = (outcome) => (claim_type, claimed, reason_code, explanation, limits, ev = null, in_message = [claimed]) => ({
    claim_type, claimed, in_message, outcome, reason_code, explanation, limits, evidence: ev,
  });
  const cant = result("cant_confirm"), warn = result("warning"), match = result("match");

  const checkSebi = (reg, names) => {
    const type = "sebi_registration";
    if (!sebi) return cant(type, reg, "SEBI_DATA_UNAVAILABLE", "We could not check the SEBI register right now.", LIMIT_SEBI);
    const rec = sebi.byReg.get(reg) ?? null;
    const ev = evidence("SEBI intermediary register", sebi, rec);
    if (!rec) {
      if (!sebi.is_sample && isFresh(sebi, today)) {
        return warn(type, reg, "NOT_IN_REGISTER", `${reg} is not in our copy of the SEBI register.`, "Our copy may lag the live register by a few days.", ev);
      }
      return cant(type, reg, "NOT_FOUND_IN_PARTIAL_DATA",
        `${reg} is not in the data we hold, but that data is a sample or out of date, so we cannot say it is unregistered.`, LIMIT_SEBI, ev);
    }
    const status = (rec.status || "").trim().toLowerCase();
    if (NOT_ACTIVE_WORDS.some((w) => status.includes(w))) {
      return warn(type, reg, "REGISTRATION_NOT_ACTIVE", `${reg} is listed as '${status}' in the register.`, LIMIT_SEBI, ev);
    }
    if (isIsoDate(rec.valid_until) && rec.valid_until < today) {
      return warn(type, reg, "REGISTRATION_NOT_ACTIVE", `${reg} is in the register, but that registration ended on ${day(rec.valid_until)}.`, LIMIT_SEBI, ev);
    }
    const same = names.filter((n) => namesMatch(n, rec.name));
    if (names.length && !same.length) {
      return warn(type, reg, "REG_NO_BELONGS_TO_OTHER", `${reg} belongs to '${rec.name}', not to the name in the message ('${names[0]}').`,
        "Names can be spelled differently; check the register entry yourself.", ev, [reg, names[0]]);
    }
    const said = [reg, ...same];
    if (!ACTIVE_STATUS.has(status)) {
      return cant(type, reg, "STATUS_UNCLEAR", `The register lists ${reg} as '${status}'. We can't tell from that whether it is active.`, LIMIT_SEBI, ev, said);
    }
    if (sebi.is_sample) {
      return cant(type, reg, "SAMPLE_DATA_ONLY", `${reg} matched a row in the simulated SEBI sample list, not the official register.`, LIMIT_SEBI, ev, said);
    }
    if (!isFresh(sebi, today)) {
      return cant(type, reg, "DATA_STALE", "The number was in our copy of the register, but that copy is out of date.", LIMIT_SEBI, ev, said);
    }
    return names.length
      ? match(type, reg, "REGISTERED_NAME_MATCHES", `${reg} is registered and the name matches.`, LIMIT_SEBI, ev, said)
      : match(type, reg, "REGISTERED_NO_NAME_GIVEN", `${reg} is registered ('${rec.name}'). The message gave no name to compare.`, LIMIT_SEBI, ev, said);
  };

  /** Scammers copy a real number but give their own phone, email or website. */
  const checkContacts = (reg) => {
    const rec = sebi?.byReg.get(reg);
    if (!rec) return null;
    const type = "contact_details";
    // Per kind that both sides give: is each value in the message also in the register entry?
    const pairs = [
      ["phone", claims.phones, digits, (rec.phone || "").split(";")],
      ["email", claims.emails, (e) => e.toLowerCase(), [rec.email || ""]],
      ["website", claims.domains, domainOf, [rec.website || ""]],
    ].flatMap(([kind, given, norm, listed]) => {
      const known = new Set(listed.map(norm).filter(Boolean));
      return given.length && known.size ? [{ kind, given: given.map((value) => ({ value, ok: known.has(norm(value)) })) }] : [];
    });
    if (!pairs.length) return null;
    const different = pairs.filter((p) => !p.given.some((g) => g.ok)).map((p) => p.kind);
    const partly = pairs.filter((p) => p.given.some((g) => g.ok) && p.given.some((g) => !g.ok)).map((p) => p.kind);
    const reported = different.length ? different : partly;
    const odd = pairs.filter((p) => reported.includes(p.kind)).flatMap((p) => p.given.filter((g) => !g.ok).map((g) => g.value));
    const agree = pairs.flatMap((p) => p.given.filter((g) => g.ok).map((g) => g.value));
    const ev = evidence("SEBI intermediary register (contact details)", sebi,
      { reg_no: rec.reg_no, name: rec.name, ...Object.fromEntries(pairs.map((p) => [p.kind, rec[p.kind]])) });
    if (different.length) {
      return warn(type, different.join(", "), "CONTACT_MISMATCH",
        `The ${join(different)} in the message ${different.length === 1 ? "differs" : "differ"} from the register entry for ${reg}. Contact the adviser only through the details in the register.`,
        LIMIT_CONTACT, ev, odd);
    }
    if (partly.length) {
      return cant(type, partly.join(", "), "CONTACT_PARTLY_MATCHES",
        `The message gives more than one ${CONTACT_KIND[partly[0]]}. One is in the register entry for ${reg}, another is not. Use only the details in the register.`,
        "Advisers can have more than one number, so an extra one is not proof of fraud.", ev, odd);
    }
    if (sebi.is_sample) {
      return cant(type, "contact details", "SAMPLE_DATA_ONLY",
        `The contact details matched a row in the simulated SEBI sample list for ${reg}, not the official register.`, LIMIT_SEBI, ev, agree);
    }
    if (!isFresh(sebi, today)) {
      return cant(type, "contact details", "DATA_STALE",
        `The contact details agree with our copy of the register entry for ${reg}, but that copy is out of date.`, LIMIT_SEBI, ev, agree);
    }
    return match(type, "contact details", "CONTACT_MATCHES", `The contact details we could compare agree with the register entry for ${reg}.`, LIMIT_SEBI, ev, agree);
  };

  const checkNameOnly = (name) => {
    if (!sebi) return cant("adviser_name", name, "SEBI_DATA_UNAVAILABLE", "We could not check the SEBI register.", LIMIT_NAME);
    const hits = sebi.rows.filter((r) => normName(r.name) === normName(name)).slice(0, 3)
      .map(({ reg_no, name: n, category, status }) => ({ reg_no, name: n, category, status }));
    const ev = evidence("SEBI intermediary register", sebi, hits.length ? { matches: hits } : null);
    return hits.length
      ? cant("adviser_name", name, "NAME_ONLY",
          "An entity with this name is registered, but the message gives no registration number, and anyone can use a real adviser's name. Ask for the number.", LIMIT_NAME, ev)
      : cant("adviser_name", name, "NAME_NOT_FOUND", "We found no exact match for this name. It may be spelled differently.", LIMIT_NAME, ev);
  };

  const checkShare = ({ symbol: sym, exchange }) => {
    const type = "listed_share";
    if (exchange === "BSE") return cant(type, `BSE: ${sym}`, "EXCHANGE_NOT_COVERED", "The message names a BSE share. We only hold NSE's list, so we can't check it.", LIMIT_SHARE, null, [sym]);
    if (!nse) return cant(type, sym, "NSE_DATA_UNAVAILABLE", "We could not check the NSE list.", LIMIT_SHARE);
    const row = nse.bySymbol.get(sym);
    const ev = evidence("NSE list of listed equities", nse, row ? { symbol: sym, company_name: row[0], series: row[1], isin: row[2], listing_date: row[3] } : null);
    if (!row) {
      if (FUND.test(sym)) {
        return cant(type, sym, "FUND_NOT_COVERED", `${sym} looks like an exchange-traded fund. Funds are on a separate NSE list that we don't hold.`, LIMIT_SHARE, ev);
      }
      if (exchange === "NSE" && !nse.is_sample && isFresh(nse, today)) {
        return warn(type, `NSE: ${sym}`, "NOT_LISTED_ON_NSE", `The message says ${sym} trades on NSE, but it is not on NSE's main list of shares.`,
          "Small-company (SME) shares are on a separate NSE list that we don't hold, and symbols change after mergers. Check the company name on NSE's website.", ev, [sym]);
      }
      return cant(type, sym, "SYMBOL_NOT_FOUND", `We did not find ${sym} in the NSE data we hold.`, LIMIT_SHARE, ev);
    }
    if (nse.is_sample) return cant(type, sym, "SAMPLE_DATA_ONLY", `${sym} matched a row in the simulated NSE sample list, not the official list.`, LIMIT_SHARE, ev);
    if (!isFresh(nse, today)) return cant(type, sym, "DATA_STALE", `${sym} is in our copy of the NSE list, but that copy is out of date.`, LIMIT_SHARE, ev);
    return match(type, sym, "LISTED_ON_NSE", `${sym} (${row[0]}) is listed on NSE.`, LIMIT_SHARE, ev);
  };

  // Words in capitals beside "buy" or "target" are shares only when NSE lists them.
  const bare = claims.maybe_symbols.filter((s) => nse?.bySymbol.has(s)).slice(0, 5 - claims.shares.length).map((symbol) => ({ symbol, exchange: null }));
  const results = [
    ...claims.sebi_reg_nos.flatMap((reg) => [checkSebi(reg, claims.adviser_names), checkContacts(reg)].filter(Boolean)),
    ...(claims.sebi_reg_nos.length ? [] : claims.adviser_names.map(checkNameOnly)),
    ...[...claims.shares, ...bare].map(checkShare),
  ];

  const tally = (outcome) => results.filter((r) => r.outcome === outcome).length;
  const [warnings, matches, unsure] = [tally("warning"), tally("match"), tally("cant_confirm")];
  const verdict = warnings ? "warning_sign" : results.length && matches === results.length ? "records_match" : "cant_confirm";
  // With warning signs in the wording, the answer never leads with "Records match", nor counts matches in its summary.
  const worded = claims.wording.length > 0, real = worded && realBut(results);
  const parts = [
    warnings && plural(warnings, "warning sign", "warning signs") + (worded ? " in the records" : ""),
    !worded && matches && plural(matches, "record matches", "records match"),
    unsure && plural(unsure, "claim we can't confirm", "claims we can't confirm"),
  ].filter(Boolean);

  const contradictions = claims.sebi_reg_nos.length > 1 ? ["The message gives more than one SEBI registration number."] : [];
  for (const r of results) {
    if (r.reason_code === "REG_NO_BELONGS_TO_OTHER") {
      contradictions.push(`${r.claimed} is in the SEBI register under a different name from the one in this message.`);
    }
    if (r.reason_code === "CONTACT_MISMATCH") {
      const kinds = r.claimed.split(", ");
      contradictions.push(
        `${r.evidence.record.reg_no} is in the register, but the ${join(kinds)} in this message ${kinds.length === 1 ? "is not the one listed there" : "are not the ones listed there"}.`,
      );
    }
  }

  const compared = new Set(results.filter((r) => r.claim_type === "contact_details").flatMap((r) => Object.keys(r.evidence.record)));
  const alone = [["phone", claims.phones], ["email", claims.emails]]
    .filter(([kind, given]) => given.length && !compared.has(kind)).map(([kind]) => CONTACT_KIND[kind]);

  const upi_signals = claims.upi_ids.map((upi_id) => {
    const [handle, psp] = upi_id.split("@");
    // SEBI's format is "@valid" plus the bank's name (abc.brk@validhdfc), so it must come first.
    const isValidPsp = psp.startsWith("valid");
    return {
      upi_id, handle, psp,
      signal: isValidPsp ? "valid_suffix" : "unverified_payee",
      note: isValidPsp
        ? `'@${psp}' is the form SEBI has asked registered firms to use. Still check the payee's name in SEBI Check and in your UPI app before you pay.`
        : `Money would go to '${handle}' on '@${psp}', which may not be the adviser named. SEBI has asked registered firms to collect money through UPI IDs with '@valid' before the bank's name.`,
    };
  });

  const lists = [["SEBI register", sebi], ["NSE share list", nse]].filter(([, l]) => l);
  const madeUp = lists.filter(([, l]) => l.is_sample).map(([name]) => name);
  const notices = [
    madeUp.length &&
      `SAMPLE DATA: the ${join(madeUp)} on this server ${madeUp.length === 1 ? "is a small, made-up sample" : "are small, made-up samples"}, not the real records. Results are for testing the prototype only.`,
    ...lists.filter(([, l]) => !l.is_sample && !isFresh(l, today))
      .map(([name, l]) => `OUT OF DATE: our copy of the ${name} is from ${day(l.as_of)}. Until it is updated we can't confirm anything from it.`),
  ].filter(Boolean);

  return {
    verdict,
    verdict_label: worded ? WORDING_LABEL : VERDICT_LABEL[verdict],
    summary: real || parts.length ? [real, parts.length && `${parts.join(", ")}.`].filter(Boolean).join(" ") : "We found nothing we could check: no SEBI registration number, adviser name or share symbol.",
    results,
    contradictions,
    upi_signals,
    wording: claims.wording,
    not_checked: [
      alone.length && `The ${join(alone)}: we had nothing in the register to compare ${alone.length === 1 ? "it" : "them"} with.`,
      claims.upi_ids.length && "Who owns the UPI ID: we can't look that up. Check it on SEBI Check before you pay.",
      claims.domains.length && "Website or app links: we don't open them or check where they lead.",
      "The wording, beyond a few common warning phrases. A scam can be written without any of them.",
    ].filter(Boolean),
    data_notice: notices.join(" ") || null,
    disclaimer: DISCLAIMER,
    extracted_by: "rules",
    stored: null,
    save_failed: false,
  };
}
