// The Worker's API, end to end, against a real SQL database (node:sqlite standing in for D1).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, test } from "node:test";
import { createWorker, indiaToday } from "../handler.js";

const DATA = {
  sebi: [{ reg_no: "INH990000201", name: "SAMPLE Kiran Mehta Research", category: "Research Analyst", status: "active", valid_until: "2030-01-15", email: "kiran@sample.example", phone: "9990000201", website: "" }],
  sebi_as_of: indiaToday(), sebi_is_sample: true,
  nse: { INFY: ["Infosys Limited", "EQ", "INE009A01021", "08-FEB-1995"] }, nse_as_of: indiaToday(), nse_is_sample: false,
};
const TIP = "Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: INFY. Call 98765 43210, pay vip.profit@ybl";

/** The part of Cloudflare's D1 interface that the Worker uses. */
function d1(db) {
  const wrap = (sql, args = []) => ({
    bind: (...a) => wrap(sql, a),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    first: async () => db.prepare(sql).get(...args) ?? null,
  });
  return { prepare: (sql) => wrap(sql) };
}

let db, env, logs;
const worker = createWorker(DATA);
const call = (path, { method = "GET", body, headers } = {}) =>
  worker.fetch(new Request(`https://asli.test${path}`, { method, body, headers, ...(body instanceof ReadableStream && { duplex: "half" }) }), env);
const post = (json, headers) => call("/v1/check", { method: "POST", body: typeof json === "string" ? json : JSON.stringify(json), headers });
const errorOf = async (res) => [res.status, (await res.json()).error];

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  logs = [];
  console.log = console.error = (line) => logs.push(line);
  env = {
    DB: d1(db),
    ASSETS: { fetch: async (r) => (r.url.endsWith("/assets/app-abc.js") ? new Response("ok") : new Response("missing", { status: 404 })) },
  };
});

test("a check answers with the rules' result and stores nothing by default", async () => {
  const res = await post({ text: TIP });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.verdict, "warning_sign");
  assert.deepEqual(body.results.map((r) => r.reason_code), ["SAMPLE_DATA_ONLY", "CONTACT_MISMATCH", "LISTED_ON_NSE"]);
  assert.equal(body.stored, null);
  assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master").get().n, 0);
});

test("security headers are on every kind of answer", async () => {
  for (const res of [await call("/health"), await call("/v1/nope"), await post("{"), await call("/assets/app-abc.js"), await call("/assets/gone.js")]) {
    for (const h of ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "strict-transport-security", "content-security-policy"]) {
      assert.ok(res.headers.get(h), h);
    }
  }
  assert.match((await call("/health")).headers.get("x-request-id"), /^[0-9a-f]{16}$/);
});

test("pages that Cloudflare serves by itself get the same headers (public/_headers)", async () => {
  const lines = readFileSync(new URL("../../Asli_frontend_v0.2/asli-frontend/public/_headers", import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("  "));
  const sent = (await call("/assets/app-abc.js")).headers;
  assert.equal(lines.length, 6);
  for (const line of lines) {
    const [, name, value] = /^  ([A-Za-z-]+): (.+)$/.exec(line);
    assert.equal(sent.get(name), value, name);
  }
});

test("a missing asset is never cached, a real one always is", async () => {
  assert.equal((await call("/assets/gone.js")).headers.get("cache-control"), "no-store");
  assert.match((await call("/assets/app-abc.js")).headers.get("cache-control"), /immutable/);
});

test("bad input is refused without repeating it", async () => {
  const cases = [
    ["{not json<script>", 400, "body"],
    ["[]", 400, "body"],
    [{}, 400, "text"],
    [{ text: 5 }, 400, "text"],
    [{ text: "" }, 400, "text"],
    [{ text: "hi", verdict: "records_match" }, 400, "verdict"],
    [{ text: "hi", store_with_consent: "yes" }, 400, "store_with_consent"],
  ];
  for (const [json, status, field] of cases) {
    const res = await post(json);
    const text = await res.clone().text();
    const [got, error] = await errorOf(res);
    assert.deepEqual([got, error.code, error.details[0].field], [status, "bad_request", field]);
    assert.ok(!text.includes("<script>") && error.request_id);
  }
});

test("size limits: 4,000 characters, 32 KB, with or without Content-Length", async () => {
  assert.equal((await post({ text: "a".repeat(4000) })).status, 200);
  assert.equal((await post({ text: "😀".repeat(4000) })).status, 200);
  assert.deepEqual((await errorOf(await post({ text: "a".repeat(4001) }))).at(0), 413);
  assert.equal((await post({ text: "a".repeat(40_000) })).status, 413);
  let sent = 0;
  const endless = new ReadableStream({ pull(c) { sent++; c.enqueue(new Uint8Array(4096)); } });
  assert.equal((await call("/v1/check", { method: "POST", body: endless })).status, 413);
  assert.ok(sent < 20, "stops reading soon after the limit");
});

test("wrong method is 405 and says what is allowed; unknown API paths are JSON 404s", async () => {
  const res = await call("/v1/check");
  assert.equal(res.headers.get("allow"), "POST");
  assert.deepEqual((await errorOf(res)).at(0), 405);
  assert.equal((await call("/health", { method: "POST" })).status, 405);
  const [status, error] = await errorOf(await call("/v1/nope"));
  assert.deepEqual([status, error.code], [404, "not_found"]);
});

test("HEAD works for uptime monitors", async () => {
  const res = await call("/health", { method: "HEAD" });
  assert.deepEqual([res.status, await res.text()], [200, ""]);
});

test("rate limit: 429 with Retry-After, on checks and saved checks, not on health", async () => {
  env.LIMITER = { limit: async ({ key }) => ({ success: key !== "1.2.3.4" }) };
  const headers = { "cf-connecting-ip": "1.2.3.4" };
  for (const res of [await post({ text: "hi" }, headers), await call("/v1/checks/x", { headers })]) {
    assert.deepEqual([res.status, res.headers.get("retry-after")], [429, "60"]);
  }
  assert.equal((await call("/health", { headers })).status, 200);
  assert.equal((await post({ text: "hi" }, { "cf-connecting-ip": "5.6.7.8" })).status, 200);
});

test("save, read, delete: only with the token, and without contact details", async () => {
  const { stored } = await (await post({ text: TIP, store_with_consent: true })).json();
  const at = (token, method = "GET", id = stored.check_id) => call(`/v1/checks/${id}`, { method, headers: { "x-access-token": token } });

  const row = JSON.stringify(db.prepare("SELECT * FROM stored_checks").all());
  for (const secret of ["98765", "vip.profit", "Kiran", stored.access_token]) assert.ok(!row.includes(secret), secret);

  const got = await (await at(stored.access_token)).json();
  assert.equal(got.stored.verdict, "warning_sign");
  assert.equal((await at(stored.access_token, "GET", stored.check_id.toUpperCase())).status, 200);
  for (const [t, m] of [["wrong", "GET"], ["wrong", "DELETE"], ["x".repeat(101), "GET"]]) assert.equal((await at(t, m)).status, 404);
  assert.equal((await call(`/v1/checks/${stored.check_id}`)).status, 404);
  assert.equal((await at("x", "GET", "1%20OR%201=1")).status, 404);
  assert.deepEqual(await (await at(stored.access_token, "DELETE")).json(), { deleted: true });
  assert.equal((await at(stored.access_token)).status, 404);
  assert.equal((await at(stored.access_token, "DELETE")).status, 404);
});

test("wording is answered but never stored", async () => {
  const body = await (await post({ text: "Guaranteed 300% returns in 15 days, join our VIP Telegram", store_with_consent: true })).json();
  assert.deepEqual(body.wording.map((w) => w.kind), ["guaranteed_returns", "return_in_time", "paid_group"]);
  assert.equal(body.verdict, "cant_confirm");
  const row = JSON.stringify(db.prepare("SELECT * FROM stored_checks").all());
  assert.ok(!/300%|guaranteed|telegram/i.test(row));
});

test("\"Guaranteed returns, buy INFY\" never leads with a match, saved or not", async () => {
  const save = async (text) => {
    const body = await (await post({ text, store_with_consent: true })).json();
    const got = await (await call(`/v1/checks/${body.stored.check_id}`, { headers: { "x-access-token": body.stored.access_token } })).json();
    return [body.verdict, body.verdict_label, body.summary, got.stored.verdict, got.stored.wording_warning];
  };
  assert.deepEqual(await save("Guaranteed returns, buy INFY"),
    ["records_match", "Warning signs in the wording", "The share is real, but that doesn't make this offer safe.", "records_match", true]);
  assert.deepEqual(await save("buy INFY"), ["records_match", "Records match", "1 record matches.", "records_match", false]);
});

test("expired checks can't be read and the daily job deletes them", async () => {
  const { stored } = await (await post({ text: TIP, store_with_consent: true })).json();
  await post({ text: TIP, store_with_consent: true });
  db.prepare("UPDATE stored_checks SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").run(stored.check_id);
  assert.equal((await call(`/v1/checks/${stored.check_id}`, { headers: { "x-access-token": stored.access_token } })).status, 404);
  await worker.scheduled({}, env);
  assert.equal(db.prepare("SELECT count(*) AS n FROM stored_checks").get().n, 1);
});

test("when the database is down the check still answers and says it was not saved", async () => {
  env.DB = { prepare: () => { throw new Error("D1_ERROR: secret detail"); } };
  const body = await (await post({ text: TIP, store_with_consent: true })).json();
  assert.deepEqual([body.verdict, body.stored, body.save_failed], ["warning_sign", null, true]);
  const [status, error] = await errorOf(await call("/v1/checks/123e4567-e89b-42d3-a456-426614174000", { headers: { "x-access-token": "t" } }));
  assert.deepEqual([status, error.code], [503, "storage_unavailable"]);
  assert.ok(!logs.join().includes("secret detail"));
});

test("logs hold no message, address, token or check ID", async () => {
  const { stored } = await (await post({ text: TIP, store_with_consent: true }, { "cf-connecting-ip": "203.0.113.9" })).json();
  await call(`/v1/checks/${stored.check_id}`, { headers: { "x-access-token": stored.access_token, "cf-connecting-ip": "203.0.113.9" } });
  const all = logs.join("\n");
  assert.ok(logs.length === 2 && all.includes('"/v1/checks/{id}"'));
  for (const secret of ["203.0.113.9", "98765", "Kiran", stored.check_id, stored.access_token]) assert.ok(!all.includes(secret), secret);
});

test("sources say how old each list is, and turn stale after 14 days", async () => {
  const fresh = await (await call("/v1/sources")).json();
  assert.deepEqual([fresh.sebi.kind, fresh.nse.kind, fresh.nse.stale], ["sample", "official", false]);
  const old = createWorker({ ...DATA, nse_as_of: indiaToday(Date.now() - 15 * 86_400_000) });
  const res = await (await old.fetch(new Request("https://asli.test/v1/sources"), env)).json();
  assert.deepEqual([res.nse.kind, res.nse.stale], ["stale", true]);
  const check = await (await old.fetch(new Request("https://asli.test/v1/check", { method: "POST", body: JSON.stringify({ text: "Buy NSE: INFY" }) }), env)).json();
  assert.deepEqual([check.verdict, check.results[0].reason_code], ["cant_confirm", "DATA_STALE"]);
  assert.match(check.data_notice, /OUT OF DATE/);
});

test("a worker without lists says so instead of guessing", async () => {
  const empty = createWorker({});
  const body = await (await empty.fetch(new Request("https://asli.test/v1/check", { method: "POST", body: JSON.stringify({ text: "INA990000101 NSE: INFY" }) }), env)).json();
  assert.deepEqual(body.results.map((r) => r.reason_code), ["SEBI_DATA_UNAVAILABLE", "NSE_DATA_UNAVAILABLE"]);
  assert.equal((await (await empty.fetch(new Request("https://asli.test/health"), env)).json()).datasets.sebi.loaded, false);
});

test("today is India's date", () => {
  assert.equal(indiaToday(Date.parse("2026-12-24T18:29:00Z")), "2026-12-24");
  assert.equal(indiaToday(Date.parse("2026-12-24T18:31:00Z")), "2026-12-25");
});
