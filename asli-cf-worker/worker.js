import DATA from "./data.json";

const MAX_TEXT_CHARS = 4000;
const DISCLAIMER =
  "Asli compares claims with copies of official lists. 'Records match' is not a safety guarantee: scammers copy real registration numbers. A warning is a sign to stop and check, not proof of fraud. This is not legal or investment advice. If you have lost money, call 1930 or report at cybercrime.gov.in.";
const LIMIT_SEBI =
  "A registered number only shows that someone with this number is registered. It does not show that this message really comes from them.";
const LIMIT_SHARE = "A listed share shows the share exists. It does not make this offer real or safe.";

const VERDICT_LABEL = {
  records_match: "Records match",
  warning_sign: "Warning sign",
  cant_confirm: "Can't confirm",
};

const API_HEADERS = {
  "content-type": "application/json",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cross-origin-resource-policy": "same-site",
  "cache-control": "no-store",
};

const WEB_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'";

const REG_NO = /\b(IN[A-Z])[\s\-]?(\d{9})\b/gi;
const SHARE_EXCH = /\b(NSE|BSE)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b/g;
const SHARE_TAG = /(?:^|\s)[#$]([A-Z][A-Z0-9]{2,19})\b/g;
const SHARE_WORD = /\b(?:symbol|stock|share|scrip)\s*[:\-]\s*([A-Z][A-Z0-9&\-]{1,19})\b/gi;
const PHONE = /(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)/g;
const EMAIL = /\b[\w.+\-]{1,64}@[\w\-]{1,63}(?:\.[\w\-]{1,63})+\b/g;
const UPI = /\b[\w.\-]{2,64}@(?!gmail|yahoo|outlook|hotmail)[a-z]{2,20}\b(?!\.)/gi;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?([a-z0-9\-]{1,63}(?:\.[a-z0-9\-]{1,63})*\.(?:com|in|net|org|co|io|app|xyz|info|biz|online|site|top|live|pro))\b(?:\/[^\s]*)?/gi;
const NAME_RE = /(?:SEBI[\s\-]*registered\s+)?(?:investment\s+)?(?:adviser|advisor|analyst|RA|IA|research\s+analyst|name)\s*[:\-]\s*([A-Z][A-Za-z.&' ]{2,60}?)(?=\s*(?:[,|\n(]|reg|SEBI|IN[A-Z]\s?\d|$))/gim;

const digits = (s) => (s || "").replace(/\D+/g, "").slice(-10);
const domainOf = (s) => (s || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
const normName = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const namesMatch = (a, b) => {
  const na = normName(a);
  const nb = normName(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const ta = new Set(na.split(" ").filter((t) => t.length > 1));
  const tb = nb.split(" ").filter((t) => t.length > 1);
  if (!ta.size || !tb.length) return false;
  const overlap = tb.filter((t) => ta.has(t)).length;
  return overlap / Math.min(ta.size, tb.length) >= 0.6;
};

function dedupe(items, cap = 5) {
  const out = [];
  for (const i of items) {
    if (i && !out.includes(i)) out.push(i);
    if (out.length >= cap) break;
  }
  return out;
}

function extractClaims(raw) {
  const text = (raw || "").slice(0, MAX_TEXT_CHARS).replace(/\r\n/g, "\n");
  const regs = dedupe([...text.matchAll(REG_NO)].map((m) => `${m[1].toUpperCase()}${m[2]}`));
  const shares = [];
  const seen = new Set();
  const pushShare = (sym, exch) => {
    const s = sym.toUpperCase();
    if (!seen.has(s) && !/^IN[A-Z]\d{9}$/i.test(s)) {
      seen.add(s);
      shares.push({ symbol: s, exchange: exch ? exch.toUpperCase() : null });
    }
  };
  for (const m of text.matchAll(SHARE_EXCH)) pushShare(m[2], m[1]);
  for (const m of text.matchAll(SHARE_TAG)) pushShare(m[1], null);
  for (const m of text.matchAll(SHARE_WORD)) pushShare(m[1], null);
  const emails = dedupe([...text.matchAll(EMAIL)].map((m) => m[0].toLowerCase()));
  const upis = dedupe([...text.matchAll(UPI)].map((m) => m[0].toLowerCase()).filter((u) => !emails.includes(u)));
  const emailDomains = new Set(emails.map((e) => e.split("@")[1]));
  const domains = dedupe([...text.matchAll(URL_RE)].map((m) => domainOf(m[1])).filter((d) => !emailDomains.has(d)));
  const names = dedupe(
    [...text.matchAll(NAME_RE)]
      .map((m) => m[1].replace(/\s+/g, " ").trim().replace(/^[. ]+|[. ]+$/g, ""))
      .filter((n) => n.length >= 3 && !/IN[A-Z]\s?\d{9}/i.test(n)),
    3,
  );
  const phones = dedupe([...text.matchAll(PHONE)].map((m) => m[0].replace(/[\s\-]/g, "")));
  return { sebi_reg_nos: regs, adviser_names: names, shares: shares.slice(0, 5), phones, emails, domains, upi_ids: upis };
}

const sebiByReg = new Map(DATA.sebi.map((r) => [r.reg_no.toUpperCase(), r]));

function decide(claims) {
  const results = [];
  for (const reg of claims.sebi_reg_nos) {
    const rec = sebiByReg.get(reg.toUpperCase()) || null;
    const ev = { source: "SEBI intermediary register", dataset_as_of: DATA.sebi_as_of, is_sample_data: DATA.sebi_is_sample, record: rec };
    if (!rec) {
      results.push({
        claim_type: "sebi_registration",
        claimed: reg,
        outcome: "cant_confirm",
        reason_code: "NOT_IN_SAMPLE_DATA",
        explanation: "Not found in our copy of the SEBI register. Because this is sample data, we cannot treat it as a warning.",
        limits: LIMIT_SEBI,
        evidence: ev,
      });
      continue;
    }
    const status = (rec.status || "").toLowerCase();
    if (status && status !== "active" && status !== "registered") {
      results.push({
        claim_type: "sebi_registration",
        claimed: reg,
        outcome: "warning",
        reason_code: "STATUS_NOT_ACTIVE",
        explanation: `${reg} is listed as '${rec.status}' in our copy of the register.`,
        limits: LIMIT_SEBI,
        evidence: ev,
      });
    } else if (claims.adviser_names.length && !claims.adviser_names.some((n) => namesMatch(n, rec.name))) {
      results.push({
        claim_type: "sebi_registration",
        claimed: reg,
        outcome: "warning",
        reason_code: "NAME_MISMATCH",
        explanation: `${reg} is registered to '${rec.name}', not the name claimed in the message.`,
        limits: LIMIT_SEBI,
        evidence: ev,
      });
    } else if (DATA.sebi_is_sample) {
      results.push({
        claim_type: "sebi_registration",
        claimed: reg,
        outcome: "cant_confirm",
        reason_code: "SAMPLE_DATA_ONLY",
        explanation: `${reg} matched a row in the simulated SEBI sample list, not the official register.`,
        limits: LIMIT_SEBI,
        evidence: ev,
      });
    } else {
      results.push({
        claim_type: "sebi_registration",
        claimed: reg,
        outcome: "match",
        reason_code: "REGISTERED_NAME_MATCHES",
        explanation: `${reg} is listed as '${rec.name}' (${rec.category || "intermediary"}, ${rec.status || "active"}).`,
        limits: LIMIT_SEBI,
        evidence: ev,
      });
    }

    // Contact details check
    const mismatches = [];
    let compared = 0;
    if (claims.phones.length && rec.phone) {
      compared++;
      const regPhones = new Set(rec.phone.split(";").map(digits));
      if (!claims.phones.some((p) => regPhones.has(digits(p)))) mismatches.push("phone");
    }
    if (claims.emails.length && rec.email) {
      compared++;
      if (!claims.emails.some((e) => e.toLowerCase() === rec.email.toLowerCase())) mismatches.push("e-mail");
    }
    if (claims.domains.length && rec.website) {
      compared++;
      if (!claims.domains.some((d) => domainOf(d) === domainOf(rec.website))) mismatches.push("website");
    }
    if (compared > 0) {
      const cev = {
        source: "SEBI intermediary register (contact details)",
        dataset_as_of: DATA.sebi_as_of,
        is_sample_data: DATA.sebi_is_sample,
        record: { reg_no: rec.reg_no, name: rec.name },
      };
      if (mismatches.length) {
        const verb = mismatches.length === 1 ? "differs" : "differ";
        results.push({
          claim_type: "contact_details",
          claimed: mismatches.join(", "),
          outcome: "warning",
          reason_code: "CONTACT_MISMATCH",
          explanation: `The ${mismatches.join(", ")} in the message ${verb} from the register entry for ${reg}. Contact the adviser only through the details in the register.`,
          limits: "Advisers can have more than one number; this is a warning sign, not proof.",
          evidence: cev,
        });
      } else if (DATA.sebi_is_sample) {
        results.push({
          claim_type: "contact_details",
          claimed: "contact details",
          outcome: "cant_confirm",
          reason_code: "SAMPLE_DATA_ONLY",
          explanation: `The contact details matched a row in the simulated SEBI sample list for ${reg}, not the official register.`,
          limits: LIMIT_SEBI,
          evidence: cev,
        });
      } else {
        results.push({
          claim_type: "contact_details",
          claimed: "contact details",
          outcome: "match",
          reason_code: "CONTACT_MATCHES",
          explanation: `The contact details we could compare agree with the register entry for ${reg}.`,
          limits: LIMIT_SEBI,
          evidence: cev,
        });
      }
    }
  }

  if (!claims.sebi_reg_nos.length) {
    for (const n of claims.adviser_names) {
      const hits = DATA.sebi.filter((r) => namesMatch(n, r.name));
      results.push({
        claim_type: "adviser_name",
        claimed: n,
        outcome: "cant_confirm",
        reason_code: hits.length ? "NAME_ONLY" : "NAME_NOT_FOUND",
        explanation: hits.length
          ? "An entity with this name is registered, but the message gives no registration number, and anyone can use a real adviser's name. Ask for the number."
          : "We found no exact match for this name. It may be spelled differently.",
        limits: "Without a registration number we cannot tie a name to one register entry.",
        evidence: { source: "SEBI intermediary register", dataset_as_of: DATA.sebi_as_of, is_sample_data: DATA.sebi_is_sample, record: hits.length ? { matches: hits.slice(0, 3) } : null },
      });
    }
  }

  for (const s of claims.shares) {
    if (s.exchange === "BSE") {
      results.push({
        claim_type: "listed_share",
        claimed: `BSE: ${s.symbol}`,
        outcome: "cant_confirm",
        reason_code: "EXCHANGE_NOT_COVERED",
        explanation: "The message names a BSE share. Version 1 checks NSE only.",
        limits: LIMIT_SHARE,
        evidence: null,
      });
      continue;
    }
    const row = DATA.nse[s.symbol];
    const ev = {
      source: "NSE list of listed equities",
      dataset_as_of: DATA.nse_as_of,
      is_sample_data: DATA.nse_is_sample,
      record: row ? { symbol: s.symbol, company_name: row[0], series: row[1], isin: row[2], listing_date: row[3] } : null,
    };
    if (!row) {
      if (s.exchange === "NSE" && !DATA.nse_is_sample) {
        results.push({
          claim_type: "listed_share",
          claimed: `NSE: ${s.symbol}`,
          outcome: "warning",
          reason_code: "NOT_LISTED_ON_NSE",
          explanation: `The message says ${s.symbol} trades on NSE, but it is not on NSE's list.`,
          limits: "Symbols change after mergers and renames; check the company name.",
          evidence: ev,
        });
      } else {
        results.push({
          claim_type: "listed_share",
          claimed: s.symbol,
          outcome: "cant_confirm",
          reason_code: "SYMBOL_NOT_FOUND",
          explanation: `We did not find ${s.symbol} in the NSE data we hold.`,
          limits: LIMIT_SHARE,
          evidence: ev,
        });
      }
    } else {
      results.push({
        claim_type: "listed_share",
        claimed: s.symbol,
        outcome: "match",
        reason_code: "LISTED_ON_NSE",
        explanation: `${s.symbol} (${row[0]}) is listed on NSE.`,
        limits: LIMIT_SHARE,
        evidence: ev,
      });
    }
  }

  const outcomes = results.map((r) => r.outcome);
  let verdict = "cant_confirm";
  if (outcomes.includes("warning")) verdict = "warning_sign";
  else if (outcomes.length && outcomes.every((o) => o === "match")) verdict = "records_match";

  const nW = outcomes.filter((o) => o === "warning").length;
  const nM = outcomes.filter((o) => o === "match").length;
  const nC = outcomes.filter((o) => o === "cant_confirm").length;
  const summary = results.length
    ? `${nW} warning, ${nM} match, ${nC} can't confirm.`
    : "We found nothing we could check: no SEBI registration number, adviser name or share symbol.";

  const contradictions = [];
  if (claims.sebi_reg_nos.length > 1) contradictions.push("The message cites multiple SEBI registration numbers.");
  for (const r of results) {
    if (r.claim_type === "sebi_registration" && r.reason_code === "NAME_MISMATCH") {
      contradictions.push(`${r.claimed} is in the SEBI register under a different name than claimed in the message.`);
    }
    if (r.claim_type === "contact_details" && r.reason_code === "CONTACT_MISMATCH") {
      const who = r.evidence?.record?.reg_no || "the SEBI register entry";
      contradictions.push(`${who} is in the register, but the ${r.claimed} in this message contradicts that record.`);
    }
  }

  const upi_signals = claims.upi_ids
    .filter((u) => u.includes("@"))
    .map((u) => {
      const [handle, psp] = u.split("@", 2);
      const isValidPsp = psp.toLowerCase().includes("valid");
      return {
        upi_id: u,
        handle,
        psp,
        signal: isValidPsp ? "valid_suffix" : "unverified_payee",
        note: isValidPsp
          ? `Uses '@${psp}' — still confirm the registered payee name in SEBI Check and your UPI app before paying.`
          : `Money goes to '${handle}' on '@${psp}', not necessarily the named adviser. Legitimate SEBI intermediaries use '@valid' UPI handles.`,
      };
    });

  const not_checked = [];
  if (claims.upi_ids.length) not_checked.push("Payee (UPI ID): shown above as a payment destination signal only, not proof. Verify @valid handles on SEBI Check.");
  if (claims.domains.length) not_checked.push("Website or app links: not checked in version 1.");
  not_checked.push("Wording of the message (scam patterns): not checked in version 1.");

  const data_notice =
    DATA.sebi_is_sample || DATA.nse_is_sample
      ? "SAMPLE DATA: SEBI register on this server is a small, made-up sample list. NSE listed equities are real official data."
      : null;

  return {
    verdict,
    verdict_label: VERDICT_LABEL[verdict],
    summary,
    results,
    contradictions,
    upi_signals,
    not_checked,
    data_notice,
    disclaimer: DISCLAIMER,
    extracted_by: "rules",
    stored: null,
  };
}

// ---------- Saved checks (D1). Same rules as asli-backend/app/storage.py ----------
const RETENTION_DAYS = 30;
const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sha256 = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
let tableReady = false;
async function ensureTable(db) {
  if (tableReady) return;
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS stored_checks (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, result_json TEXT NOT NULL)",
  ).run();
  tableReady = true;
}

/** Keeps the verdict, outcomes and public identifiers only. The message and contact details are dropped. */
async function storeCheck(db, resp) {
  await ensureTable(db);
  const id = crypto.randomUUID();
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const now = new Date();
  const expires = new Date(now.getTime() + RETENTION_DAYS * 86400e3).toISOString();
  const kept = {
    verdict: resp.verdict,
    results: resp.results.map((x) => ({
      claim_type: x.claim_type,
      claimed: x.claim_type === "contact_details" ? "[contact details]" : x.claimed,
      outcome: x.outcome,
      reason_code: x.reason_code,
    })),
    extracted_by: resp.extracted_by,
  };
  await db.prepare("INSERT INTO stored_checks (id, token_hash, created_at, expires_at, result_json) VALUES (?,?,?,?,?)")
    .bind(id, await sha256(token), now.toISOString(), expires, JSON.stringify(kept)).run();
  return { check_id: id, access_token: token, expires_at: expires, note: "Save this token: it is shown once and is the only way to see or delete this record." };
}

async function savedCheck(request, db, id) {
  const token = request.headers.get("x-access-token") || "";
  if (!db || !UUID4.test(id) || !token || token.length > 100) return null;
  await ensureTable(db);
  // The token hash is part of the query, so "no such id" and "wrong token" look the same.
  const args = [id.toLowerCase(), await sha256(token), new Date().toISOString()];
  const where = "WHERE id = ? AND token_hash = ? AND expires_at > ?";
  if (request.method === "DELETE") {
    const out = await db.prepare(`DELETE FROM stored_checks ${where}`).bind(...args).run();
    return out.meta.changes ? { deleted: true } : null;
  }
  const row = await db.prepare(`SELECT * FROM stored_checks ${where}`).bind(...args).first();
  return row && { check_id: row.id, created_at: row.created_at, expires_at: row.expires_at, stored: JSON.parse(row.result_json) };
}

function jsonResp(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...API_HEADERS, ...extraHeaders },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const rid = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const h = { "x-request-id": rid };
    const fail = (status, code, message, extra = {}) => jsonResp({ error: { status, code, message, request_id: rid } }, status, { ...h, ...extra });

    if (env.LIMITER && (path === "/v1/check" || path.startsWith("/v1/checks/"))) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get("cf-connecting-ip") || "local" });
      if (!success) return fail(429, "rate_limited", "Too many checks in a short time. Wait a minute and try again.", { "retry-after": "60" });
    }

    if (path === "/health" && request.method === "GET") {
      return jsonResp(
        {
          status: "ok",
          db: "embedded",
          datasets: {
            sebi: { loaded: true, as_of: DATA.sebi_as_of, is_sample_data: DATA.sebi_is_sample, records: DATA.sebi.length, stale: false },
            nse: { loaded: true, as_of: DATA.nse_as_of, is_sample_data: DATA.nse_is_sample, records: Object.keys(DATA.nse).length, stale: false },
          },
        },
        200,
        h,
      );
    }

    if (path === "/v1/sources" && request.method === "GET") {
      return jsonResp(
        {
          sebi: {
            name: "SEBI register of intermediaries (investment advisers, research analysts, brokers)",
            official_site: "https://www.sebi.gov.in",
            url: "https://www.sebi.gov.in",
            loaded: true,
            kind: DATA.sebi_is_sample ? "sample" : "official",
            as_of: DATA.sebi_as_of,
            is_sample_data: DATA.sebi_is_sample,
            records: DATA.sebi.length,
            record_count: DATA.sebi.length,
            stale: false,
          },
          nse: {
            name: "NSE list of listed equity securities (EQUITY_L.csv)",
            official_site: "https://www.nseindia.com",
            url: "https://www.nseindia.com",
            loaded: true,
            kind: DATA.nse_is_sample ? "sample" : "official",
            as_of: DATA.nse_as_of,
            is_sample_data: DATA.nse_is_sample,
            records: Object.keys(DATA.nse).length,
            record_count: Object.keys(DATA.nse).length,
            stale: false,
          },
          rules: "Fixed rules decide every result. A model, if enabled, only reads screenshots.",
          image_reading: false,
        },
        200,
        { ...h, "cache-control": "public, max-age=300" },
      );
    }

    if (path === "/v1/check" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResp({ error: { status: 400, code: "invalid_json", message: "Could not read JSON body.", request_id: rid } }, 400, h);
      }
      const text = typeof body?.text === "string" ? body.text : "";
      if (!text.trim() || text.length > MAX_TEXT_CHARS) {
        return jsonResp(
          { error: { status: 422, code: "invalid_input", message: `Paste between 1 and ${MAX_TEXT_CHARS} characters.`, request_id: rid } },
          422,
          h,
        );
      }
      const result = decide(extractClaims(text));
      if (body.store_with_consent === true) {
        try {
          result.stored = await storeCheck(env.DB, result);
        } catch (e) {
          console.error("store_failed", e?.name);
          result.save_failed = true; // the check itself still stands; the page says it was not saved
        }
      }
      return jsonResp(result, 200, h);
    }

    if (path === "/v1/check/image" && request.method === "POST") {
      return jsonResp(
        {
          error: {
            status: 503,
            code: "image_reading_unavailable",
            message: "Reading screenshots is not switched on for this server. Paste the text instead.",
            request_id: rid,
          },
        },
        503,
        h,
      );
    }

    if (path.startsWith("/v1/checks/") && (request.method === "GET" || request.method === "DELETE")) {
      try {
        const out = await savedCheck(request, env.DB, path.slice("/v1/checks/".length));
        return out ? jsonResp(out, 200, h) : fail(404, "not_found", "Not found.");
      } catch (e) {
        console.error("saved_check_failed", e?.name);
        return fail(503, "storage_unavailable", "Saved checks can't be reached right now. Try again shortly.");
      }
    }
    if (path.startsWith("/v1/")) return fail(404, "not_found", "Not found.");

    // Serve static SPA assets with WEB_CSP
    const assetRes = await env.ASSETS.fetch(request);
    const outHeaders = new Headers(assetRes.headers);
    if (path.startsWith("/assets/")) {
      // File names carry a content hash, so a real file never changes. A miss must never be remembered:
      // during a deploy it can happen for a second, and a cached miss would keep the page broken.
      const good = assetRes.status === 200 || assetRes.status === 304;
      outHeaders.set("cache-control", good ? "public, max-age=31536000, immutable" : "no-store");
    }
    outHeaders.set("x-content-type-options", "nosniff");
    outHeaders.set("x-frame-options", "DENY");
    outHeaders.set("referrer-policy", "no-referrer");
    outHeaders.set("content-security-policy", WEB_CSP);
    return new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers: outHeaders });
  },

  /** Daily: deletes saved checks that have passed their 30 days. */
  async scheduled(_event, env) {
    await ensureTable(env.DB);
    await env.DB.prepare("DELETE FROM stored_checks WHERE expires_at <= ?").bind(new Date().toISOString()).run();
  },
};
