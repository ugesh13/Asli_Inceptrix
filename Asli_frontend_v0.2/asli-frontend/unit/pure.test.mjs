// Tests for the parts with no browser in them. Run with: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asRead, markUp, shorten } from "../src/views/marks.ts";
import { fmtDate, fmtPhone, headTone, realBut, EXAMPLES } from "../src/views/labels.ts";
import { listsUsed, shareText } from "../src/views/share.ts";
import { inLang, toHindi } from "../src/api/hindi.ts";

const golden = JSON.parse(readFileSync(new URL("../../../asli-backend/tests/engine/golden.json", import.meta.url), "utf8"));
const cases = JSON.parse(readFileSync(new URL("../../../asli-backend/tests/engine/cases.json", import.meta.url), "utf8")).cases;
const claim = (over) => ({ claim_type: "sebi_registration", claimed: "INA990000101", in_message: ["INA990000101"], outcome: "cant_confirm", reason_code: "X", explanation: "", limits: "", evidence: null, ...over });
const marked = (pieces) => pieces.filter((p) => p.claim !== undefined).map((p) => [p.text, p.claim]);
const joined = (pieces) => pieces.map((p) => p.text).join("");

test("the message is shown the way the engine reads it", () => {
  assert.equal(asRead("ＩＮＡ ९८७६५\u200b४३२१०\r\nok"), "INA 9876543210\nok");
  assert.equal(asRead("০১২৩৪৫৬৭৮৯ ௦௧௨"), "0123456789 012");
});

test("a value is found again with spaces, hyphens and other capitals, but not inside a longer one", () => {
  const res = { results: [claim(), claim({ claim_type: "contact_details", claimed: "phone", in_message: ["9876543210"], outcome: "warning" })], upi_signals: [{ upi_id: "asha@okbank" }] };
  const msg = "Asha, ina 990000101. Call 98765-43210, not 987654321099. Pay Asha@okbank.";
  const pieces = markUp(msg, res);
  assert.equal(joined(pieces), msg);
  assert.deepEqual(marked(pieces), [["ina 990000101", 0], ["98765-43210", 1], ["Asha@okbank", "upi"]]);
});

test("marks never overlap, and a warning wins over a match for the same words", () => {
  const res = { results: [claim({ outcome: "match", in_message: ["Asha Rao"] }), claim({ outcome: "warning", in_message: ["Asha Rao"] }), claim({ in_message: ["Rao"] })] };
  assert.deepEqual(marked(markUp("Name: Asha Rao", res)), [["Asha Rao", 1]]);
});

test("warning phrases are marked too, each kind at least once, without hiding what was looked up", () => {
  const c = cases.find((c) => c.name.startsWith("wording: promise")), pieces = markUp(c.text, golden[c.name]);
  assert.equal(joined(pieces), c.text);
  assert.deepEqual(marked(pieces), [["Guaranteed 300% returns", "word-0"], ["in 15 days", "word-1"], ["join our", "word-3"], ["VIP Telegram", "word-2"], ["pay to upi", "word-3"], ["scamtips@okaxis", "upi"]]);
  for (const c of cases) golden[c.name].wording.forEach((w, i) => assert.ok(marked(markUp(c.text, golden[c.name])).some(([, id]) => id === `word-${i}`), `${c.name}: ${w.kind}`));
});

test("shared text gives the reasons for wording, never the sender's words", () => {
  const out = shareText(golden[cases.find((c) => c.name.startsWith("wording: promise")).name], "en", "https://example.test", "2026-12-24");
  assert.ok(out.includes("Warning signs in the wording (4):") && out.includes("Nobody can guarantee a return"));
  assert.ok(!/300%|VIP Telegram, pay|okaxis/.test(out));
});

test("with a wording warning, no text we hand over leads with a match", () => {
  const c = cases.find((c) => c.name.startsWith("wording comes before a match"));
  const en = shareText(golden[c.name], "en", "https://example.test", "2026-12-24"), hi = shareText(golden[c.name], "hi", "https://example.test", "2026-12-24");
  assert.ok(en.split("\n\n")[1] === "Warning signs in the wording. The share is real, but that doesn't make this offer safe.", en);
  assert.ok(hi.split("\n\n")[1] === "संदेश की भाषा में चेतावनी के संकेत। शेयर असली है, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।", hi);
  for (const c of cases) {
    const res = golden[c.name], worded = res.wording.length > 0;
    assert.equal(headTone(res.verdict, worded) === "match", !worded && res.verdict === "records_match", c.name);
    if (worded) assert.equal(res.summary.startsWith(realBut(res.results) ?? ""), true, c.name); // a saved check says the same as the engine
  }
});

test("characters with a meaning in patterns are matched as plain text", () => {
  const res = { results: [claim({ in_message: ["a.b+c@x-y.com"] }), claim({ in_message: ["M&M"] })] };
  assert.deepEqual(marked(markUp("mail a.b+c@x-y.com or aXb+c@x-y.com, buy NSE: M&M", res)), [["a.b+c@x-y.com", 0], ["M&M", 1]]);
});

test("an old result without in_message still shows the message", () => {
  const { in_message: _gone, ...old } = claim();
  assert.equal(joined(markUp("INA990000101", { results: [old] })), "INA990000101");
});

test("every value the engine reports can be found again in its message", () => {
  let checked = 0;
  for (const c of cases) {
    const res = golden[c.name];
    if (!res) continue;
    const found = markUp(c.text, res).filter((p) => typeof p.claim === "number").map((p) => p.text.replace(/[\s-]/g, "").toLowerCase());
    for (const r of res.results) for (const v of r.in_message) {
      checked++;
      assert.ok(found.some((f) => f.includes(v.replace(/[\s-]/g, "").toLowerCase()) || v.replace(/[\s-]/g, "").toLowerCase().includes(f)), `${c.name}: ${v}`);
    }
  }
  assert.ok(checked > 20, `only ${checked} values checked`);
});

test("a long message is cut at a word, never through a mark", () => {
  const pieces = [{ text: "one two three four " }, { text: "INA990000101", claim: 0 }, { text: " five six seven" }];
  assert.equal(shorten(pieces, 100), pieces);
  assert.equal(joined(shorten(pieces, 10)), "one two…");
  assert.equal(joined(shorten(pieces, 22)), "one two three four INA990000101");
  assert.equal(joined(shorten(pieces, 37)), "one two three four INA990000101 five…");
});

test("the shared text holds no contact detail, UPI ID, link or token", () => {
  for (const [name, res] of Object.entries(golden)) for (const lang of ["en", "hi"]) {
    const out = shareText({ ...res, stored: { check_id: "id-123", access_token: "SECRET", expires_at: "2027-01-01", note: "" } }, lang, "https://example.test", "2026-12-24");
    for (const r of res.results) if (r.claim_type === "contact_details") for (const v of r.in_message) assert.ok(!out.includes(v), `${name}: ${v}`);
    for (const u of res.upi_signals ?? []) assert.ok(!out.includes(u.upi_id), `${name}: ${u.upi_id}`);
    assert.ok(!/SECRET|id-123/.test(out), name);
    assert.ok(out.includes("https://example.test") && out.includes("1930"), name);
    assert.ok(!/undefined|null|NaN|Invalid/.test(out), `${name}: ${out}`);
  }
});

test("a web address used as a name can't become a link in the shared text", () => {
  const res = { ...Object.values(golden)[0], results: [claim({ claim_type: "adviser_name", claimed: "join evil.com", explanation: "We found no exact match for this name. It may be spelled differently." })] };
  assert.ok(!shareText(res, "en", "https://example.test", "2026-12-24").includes("evil.com"));
});

test("each list is named once, with its date and whether it is a sample", () => {
  const ev = (source, is_sample_data) => ({ source, dataset_as_of: "2026-12-18", is_sample_data, record: null });
  const res = { results: [claim({ evidence: ev("SEBI intermediary register", true) }), claim({ evidence: ev("SEBI intermediary register (contact details)", true) }), claim({ evidence: ev("NSE list of listed equities", false) })] };
  assert.deepEqual(listsUsed(res, "en"), ["SEBI register: sample data, 18 Dec 2026", "NSE equities: 18 Dec 2026"]);
});

test("dates and phone numbers read the way people write them", () => {
  assert.equal(fmtDate("2026-12-18", "en"), "18 Dec 2026");
  assert.equal(fmtDate("2026-12-18", "hi"), "18 दिसंबर 2026");
  assert.equal(fmtDate("Perpetual", "en"), "Perpetual");
  assert.equal(fmtDate(null, "en"), "unknown date");
  for (let m = 1; m <= 12; m++) for (const [lang, locale, month] of [["en", "en-IN", "short"], ["hi", "hi-IN", "long"]]) {
    const iso = `2026-${String(m).padStart(2, "0")}-05`;
    assert.equal(fmtDate(iso, lang), new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { day: "numeric", month, year: "numeric" }));
  }
  assert.equal(fmtPhone("9876543210"), "98765 43210");
  assert.equal(fmtPhone("+919876543210"), "+91 98765 43210");
  assert.equal(fmtPhone("022-26449000"), "022-26449000");
});

test("a sentence we don't know stays in English", () => {
  assert.equal(toHindi("Something new."), null);
  assert.equal(inLang("Something new.", "hi"), "Something new.");
  assert.equal(inLang("2 warning signs, 1 record matches.", "hi"), "2 चेतावनी संकेत, 1 रिकॉर्ड मेल खाता है।");
  assert.equal(inLang("2 warning signs.", "en"), "2 warning signs.");
  assert.equal(toHindi("toString"), null);
});

test("there is one example for each result", () => assert.deepEqual(EXAMPLES.map((e) => e.id), ["warning", "match", "unknown"]));
