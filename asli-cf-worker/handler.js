/**
 * HTTP, storage and headers for the Cloudflare site. It speaks the same API as asli-backend
 * (docs/API.md): same paths, same error shape, same answers. What it decides comes from rules.js.
 */
import { MAX_DATA_AGE_DAYS, MAX_TEXT_CHARS, decide, describeList, extractClaims, openLists } from "./rules.js";

const MAX_BODY_BYTES = 32 * 1024;
const RETENTION_DAYS = 30;
const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const COMMON_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};
const API_HEADERS = {
  ...COMMON_HEADERS,
  "content-type": "application/json",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "cross-origin-resource-policy": "same-site",
  "cache-control": "no-store",
};
const WEB_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** The same codes and sentences as asli-backend/app/errors.py. */
const ERRORS = {
  400: ["bad_request", "The request was not valid."],
  404: ["not_found", "Nothing here."],
  405: ["method_not_allowed", "That method is not allowed here."],
  413: ["payload_too_large", "The request is too large."],
  429: ["rate_limited", "Too many requests. Please wait and try again."],
  500: ["internal_error", "Something went wrong on our side."],
  503: ["unavailable", "This part of the service is not available right now."],
};

class ApiError extends Error {
  constructor(status, { code, message, details, headers } = {}) {
    super(code ?? ERRORS[status][0]);
    Object.assign(this, { status, code: code ?? ERRORS[status][0], text: message ?? ERRORS[status][1], details, headers });
  }
}

/** Today's date in India, where the lists and their expiry dates come from. */
export const indiaToday = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Reads at most `limit` bytes, whatever Content-Length says. */
async function readBody(request, limit) {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413);
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) throw new ApiError(413);
    chunks.push(chunk);
  }
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}

/** Accepts exactly { text, store_with_consent? }. Says which field is wrong, never what was sent. */
function parseCheck(raw) {
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new ApiError(400, { details: [{ field: "body", problem: "json_invalid" }] });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new ApiError(400, { details: [{ field: "body", problem: "object_expected" }] });
  const details = [];
  if (!("text" in body)) details.push({ field: "text", problem: "missing" });
  else if (typeof body.text !== "string") details.push({ field: "text", problem: "string_type" });
  else if (!body.text) details.push({ field: "text", problem: "string_too_short" });
  if ("store_with_consent" in body && typeof body.store_with_consent !== "boolean") details.push({ field: "store_with_consent", problem: "bool_type" });
  for (const key of Object.keys(body)) if (key !== "text" && key !== "store_with_consent") details.push({ field: key.slice(0, 60), problem: "extra_forbidden" });
  if (details.length) throw new ApiError(400, { details: details.slice(0, 10) });
  if (body.text.length > MAX_TEXT_CHARS && Array.from(body.text).length > MAX_TEXT_CHARS) {
    throw new ApiError(413, { message: `Paste at most ${MAX_TEXT_CHARS} characters.` });
  }
  return { text: body.text, consent: body.store_with_consent === true };
}

// ---------- Saved checks (D1). The same rules as asli-backend/app/storage.py ----------

const sha256 = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const newToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

const readyDbs = new WeakSet();
async function ensureTable(db) {
  if (readyDbs.has(db)) return;
  await db
    .prepare("CREATE TABLE IF NOT EXISTS stored_checks (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, result_json TEXT NOT NULL)")
    .run();
  readyDbs.add(db);
}

/** Keeps the verdict, outcomes and public identifiers only. The message and contact details are dropped. */
async function storeCheck(db, resp) {
  await ensureTable(db);
  const id = crypto.randomUUID();
  const token = newToken();
  const now = new Date();
  const expires_at = new Date(now.getTime() + RETENTION_DAYS * 86_400_000).toISOString();
  const kept = {
    verdict: resp.verdict,
    results: resp.results.map(({ claim_type, claimed, outcome, reason_code }) => ({
      claim_type,
      claimed: claim_type === "contact_details" ? "[contact details]" : claimed,
      outcome,
      reason_code,
    })),
    extracted_by: resp.extracted_by,
    wording_warning: resp.wording.length > 0, // only whether there was any: the phrases are the sender's words
  };
  await db
    .prepare("INSERT INTO stored_checks (id, token_hash, created_at, expires_at, result_json) VALUES (?,?,?,?,?)")
    .bind(id, await sha256(token), now.toISOString(), expires_at, JSON.stringify(kept))
    .run();
  return { check_id: id, access_token: token, expires_at, note: "Save this token: it is shown once and is the only way to see or delete this record." };
}

/** GET or DELETE one saved check. "No such id" and "wrong token" get the same answer. */
async function savedCheck(request, db, id) {
  const token = request.headers.get("x-access-token") || "";
  if (!UUID4.test(id) || !token || token.length > 100) throw new ApiError(404);
  await ensureTable(db);
  const args = [id.toLowerCase(), await sha256(token), new Date().toISOString()];
  const where = "WHERE id = ? AND token_hash = ? AND expires_at > ?";
  if (request.method === "DELETE") {
    const out = await db.prepare(`DELETE FROM stored_checks ${where}`).bind(...args).run();
    if (!out.meta.changes) throw new ApiError(404);
    return { deleted: true };
  }
  const row = await db.prepare(`SELECT id, created_at, expires_at, result_json FROM stored_checks ${where}`).bind(...args).first();
  if (!row) throw new ApiError(404);
  return { check_id: row.id, created_at: row.created_at, expires_at: row.expires_at, stored: JSON.parse(row.result_json) };
}

// ---------- routes ----------

export function createWorker(data) {
  const lists = openLists(data);
  const SEBI_URL = "https://www.sebi.gov.in";
  const NSE_URL = "https://www.nseindia.com";
  const views = () => {
    const today = indiaToday();
    return { sebi: describeList(lists.sebi, SEBI_URL, today), nse: describeList(lists.nse, NSE_URL, today) };
  };

  const health = () => ({ status: "ok", db: "embedded", datasets: views() });
  const sources = () => {
    const { sebi, nse } = views();
    return {
      sebi: { name: "SEBI register of intermediaries (investment advisers, research analysts, brokers)", official_site: SEBI_URL, ...sebi },
      nse: { name: "NSE list of listed equity securities (EQUITY_L.csv)", official_site: NSE_URL, ...nse },
      max_age_days: MAX_DATA_AGE_DAYS,
      rules: "Fixed rules decide every result. A model, if enabled, only reads screenshots.",
      image_reading: false,
    };
  };
  const check = async (request, env) => {
    const { text, consent } = parseCheck(await readBody(request, MAX_BODY_BYTES));
    const result = decide(extractClaims(text), lists, indiaToday());
    if (consent) {
      try {
        result.stored = await storeCheck(env.DB, result);
      } catch (e) {
        console.error(JSON.stringify({ msg: "store_failed", error_type: e?.name }));
        result.save_failed = true; // the check itself still stands; the page says it was not saved
      }
    }
    return result;
  };
  const image = () => {
    throw new ApiError(503, { code: "image_reading_unavailable", message: "Reading screenshots is not switched on for this server. Paste the text instead." });
  };
  const saved = async (request, env, path) => {
    try {
      return await savedCheck(request, env.DB, path.slice("/v1/checks/".length));
    } catch (e) {
      if (e instanceof ApiError) throw e;
      console.error(JSON.stringify({ msg: "saved_check_failed", error_type: e?.name }));
      throw new ApiError(503, { code: "storage_unavailable", message: "Saved checks can't be reached right now. Try again shortly." });
    }
  };

  /** [does the path match, methods, limited?, what to run, extra headers] */
  const ROUTES = [
    [(p) => p === "/health", ["GET", "HEAD"], false, health],
    [(p) => p === "/v1/sources", ["GET", "HEAD"], false, sources, { "cache-control": "public, max-age=300" }],
    [(p) => p === "/v1/check", ["POST"], true, check],
    [(p) => p === "/v1/check/image", ["POST"], true, image],
    [(p) => p.startsWith("/v1/checks/"), ["GET", "DELETE"], true, saved],
  ];

  async function api(request, env, path) {
    const route = ROUTES.find(([matches]) => matches(path));
    if (!route) throw new ApiError(404);
    const [, methods, limited, run, headers] = route;
    if (!methods.includes(request.method)) throw new ApiError(405, { headers: { allow: methods.join(", ") } });
    if (limited && env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get("cf-connecting-ip") || "local" });
      if (!success) throw new ApiError(429, { headers: { "retry-after": "60" } });
    }
    return Response.json(await run(request, env, path), { headers: { ...API_HEADERS, ...headers } });
  }

  /** Every API answer goes through here: one error shape, no stack traces, one log line without personal data. */
  async function answer(request, env, path) {
    const request_id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    let res;
    try {
      res = await api(request, env, path);
    } catch (e) {
      if (!(e instanceof ApiError)) console.error(JSON.stringify({ msg: "unhandled_error", request_id, error_type: e?.name }));
      const err = e instanceof ApiError ? e : new ApiError(500);
      const error = { status: err.status, code: err.code, message: err.text, request_id, ...(err.details && { details: err.details }) };
      res = Response.json({ error }, { status: err.status, headers: { ...API_HEADERS, ...err.headers } });
    }
    res.headers.set("x-request-id", request_id);
    // No IP address, no message, no token. A saved check's ID is masked too.
    const masked = path.startsWith("/v1/checks/") ? "/v1/checks/{id}" : path.slice(0, 80);
    console.log(JSON.stringify({ msg: "request", request_id, method: request.method, path: masked, status: res.status }));
    return request.method === "HEAD" ? new Response(null, res) : res;
  }

  async function asset(request, env, path) {
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    if (path.startsWith("/assets/")) {
      // File names carry a content hash, so a real file never changes. A miss must never be remembered:
      // during a deploy it can happen for a second, and a cached miss would keep the page broken.
      const good = res.status === 200 || res.status === 304;
      headers.set("cache-control", good ? "public, max-age=31536000, immutable" : "no-store");
    }
    for (const [k, v] of Object.entries(COMMON_HEADERS)) headers.set(k, v);
    headers.set("content-security-policy", WEB_CSP);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }

  return {
    fetch(request, env) {
      const path = new URL(request.url).pathname;
      return path === "/health" || path.startsWith("/v1/") ? answer(request, env, path) : asset(request, env, path);
    },
    /** Daily: deletes saved checks that have passed their 30 days. */
    async scheduled(_event, env) {
      await ensureTable(env.DB);
      const out = await env.DB.prepare("DELETE FROM stored_checks WHERE expires_at <= ?").bind(new Date().toISOString()).run();
      console.log(JSON.stringify({ msg: "retention_purge", purged: out.meta.changes }));
    },
  };
}
