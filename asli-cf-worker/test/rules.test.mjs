// Runs the shared cases against the Worker's rules, and compares every word with the Python engine's
// output. Run from asli-cf-worker: node --test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cleanText, decide, extractClaims, openLists } from "../rules.js";

const read = (name) => JSON.parse(readFileSync(new URL(`../../asli-backend/tests/engine/${name}`, import.meta.url), "utf8"));
const spec = read("cases.json");
const golden = read("golden.json");

function lists(c) {
  const d = spec.datasets, sebi = d.sebi[c.sebi], nse = d.nse[c.nse];
  return openLists({
    sebi: sebi && d.sebi_rows, sebi_as_of: sebi?.as_of, sebi_is_sample: sebi?.is_sample,
    nse: nse && Object.fromEntries(d.nse_rows.map((r) => [r.symbol, [r.company_name, r.series, r.isin, r.listing_date]])),
    nse_as_of: nse?.as_of, nse_is_sample: nse?.is_sample,
  });
}
const run = (c) => decide(extractClaims(c.text), lists(c), c.today ?? spec.today);

for (const c of spec.cases) {
  test(c.name, () => {
    const out = run(c), want = c.expect;
    assert.deepEqual(out.results.map((r) => r.reason_code), want.codes);
    assert.equal(out.verdict, want.verdict);
    assert.equal(out.contradictions.length, want.contradictions);
    if (want.upi) assert.deepEqual(out.upi_signals.map((u) => u.signal), want.upi);
    if (want.not_checked) assert.equal(out.not_checked.length, want.not_checked);
    if (want.in_message) assert.deepEqual(out.results.map((r) => r.in_message), want.in_message);
    assert.equal(out.verdict_label === "Warning signs in the wording", out.wording.length > 0);
    if (out.wording.length) assert.doesNotMatch(out.summary, /match/);
    if (want.label) assert.equal(out.verdict_label, want.label);
    if (want.summary) assert.equal(out.summary, want.summary);
    if (want.wording) assert.deepEqual(Object.fromEntries(out.wording.map((w) => [w.kind, w.phrases])), want.wording);
    // Word for word the same answer as the Python engine.
    assert.deepEqual(JSON.parse(JSON.stringify(out)), golden[c.name]);
  });
}

test("wording.js holds the patterns of wording.py, letter for letter", () => {
  const file = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const py = Array.from(file("../../asli-backend/app/wording.py").split("def _compile")[0].matchAll(/\br"([^"]*)"/g), (m) => m[1]);
  const js = Array.from(file("../wording.js").split("const expand")[0].matchAll(/String\.raw`([^`]*)`/g), (m) => m[1]);
  assert.ok(py.length > 40);
  assert.deepEqual(js, py);
});

test("wording changes only what is read first, never the verdict or the results", () => {
  for (const c of spec.cases) {
    const claims = extractClaims(c.text), day = c.today ?? spec.today;
    const { wording: _a, verdict_label: _b, summary: _c, ...withIt } = decide(claims, lists(c), day), { wording: _d, verdict_label: _e, summary: _f, ...without } = decide({ ...claims, wording: [] }, lists(c), day);
    assert.deepEqual(withIt, without, c.name);
  }
});

test("golden.json covers every case", () => {
  assert.deepEqual(Object.keys(golden).sort(), spec.cases.map((c) => c.name).sort());
});

test("a match only ever comes from real, fresh data", () => {
  for (const c of spec.cases) {
    const today = Date.parse(c.today ?? spec.today);
    for (const r of run(c).results.filter((x) => x.outcome === "match")) {
      assert.equal(r.evidence.is_sample_data, false, c.name);
      assert.ok((today - Date.parse(r.evidence.dataset_as_of)) / 864e5 <= 14, c.name);
    }
  }
});

test("long text is cut by characters, never through the middle of an emoji", () => {
  assert.equal(cleanText("😀".repeat(5000), 4000), "😀".repeat(4000));
});

test("the same fields are found as in asli-backend/tests/test_extract.py", () => {
  const links = (t) => extractClaims(t).domains;
  assert.deepEqual(links("see https://www.fast-club.xyz/join?x=a.com now"), ["fast-club.xyz"]);
  assert.deepEqual(links("https://t.me/winners or wa.me/919876543210"), ["t.me", "wa.me"]);
  assert.deepEqual(links("Visit winners.in. Rs.4.5 lakh, e.g. today"), ["winners.in"]);
  assert.deepEqual(links("shop.example.co.in:8080/a"), ["shop.example.co.in"]);
  assert.deepEqual(links("mail a.b@firm.co.in"), []);
  const c = extractClaims("Pay -rahul.k77@okbank. Mail .help@firm-one.com!");
  assert.deepEqual([c.upi_ids, c.emails], [["rahul.k77@okbank"], ["help@firm-one.com"]]);
  const d = extractClaims("Call +91 98765 43210, mail a.b@gmail.com, pay vip.profit@ybl, visit https://www.fast-club.xyz/join");
  assert.deepEqual([d.phones, d.emails, d.upi_ids, d.domains], [["+919876543210"], ["a.b@gmail.com"], ["vip.profit@ybl"], ["fast-club.xyz"]]);
  assert.equal(extractClaims(Array.from({ length: 50 }, (_, i) => `INA99000${String(i).padStart(4, "0")}`).join(" ")).sebi_reg_nos.length, 5);
});

test("text made to slow the patterns down is still read quickly", () => {
  for (const nasty of ["a.".repeat(2000), "a-".repeat(2000), "a@".repeat(2000), "name:" + "A ".repeat(1990), "9".repeat(4000), "IN".repeat(2000), "@".repeat(4000), "join ".repeat(800), "guaranteed ".repeat(360), "5% ".repeat(1300), "share ".repeat(660), "SEBI no ".repeat(500), "after joining ".repeat(280), "BUY INFY ".repeat(440)]) {
    const t = performance.now();
    extractClaims(nasty);
    const ms = performance.now() - t;
    assert.ok(ms < 25, `${nasty.slice(0, 8)}… took ${ms.toFixed(0)} ms`);
  }
});
