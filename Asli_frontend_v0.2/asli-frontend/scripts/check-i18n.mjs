/*
 * Fails when a Hindi text is missing or a text is no longer used. Node reads the TypeScript files directly (Node 22.18 or newer).
 *  1. English and Hindi have the same keys, and lists of the same length.
 *  2. No Hindi text is just the English one, or has no Hindi letters in it.
 *  3. Every sentence the rule engine can send (asli-backend/tests/engine/golden.json) has a Hindi version.
 *  4. Every text is used somewhere in src/.
 */
import { readFileSync, readdirSync } from "node:fs";
import { STRINGS } from "../src/i18n.ts";
import { LANDING } from "../src/views/landingCopy.ts";
import { PAGES } from "../src/site.ts";
import { EXAMPLES } from "../src/views/labels.ts";
import { toHindi } from "../src/api/hindi.ts";

const problems = [];
const HINDI = /[\u0900-\u097F]/;
// Links, ids, icons, the sample UPI ID and names are the same in both languages.
const SAME = /^(#|\/|https?:|tel:)|^[a-z][A-Za-z0-9-]*$|^\S+@\S+$|^(Asli|NSE India)$/;
let texts = 0;

function compare(en, hi, path) {
  if (typeof en === "function") { compare(en(2, 2), hi?.(2, 2), `${path}()`); return; }
  if (en !== null && typeof en === "object") {
    if (hi === null || typeof hi !== "object") { problems.push(`${path}: missing in Hindi`); return; }
    for (const k of new Set([...Object.keys(en), ...Object.keys(hi)])) {
      if (!(k in en)) problems.push(`${path}.${k}: only in Hindi`);
      else if (!(k in hi)) problems.push(`${path}.${k}: missing in Hindi`);
      else compare(en[k], hi[k], `${path}.${k}`);
    }
    return;
  }
  if (typeof en !== "string" || en.trim() === "") return;
  texts++;
  if (typeof hi !== "string" || hi === "") problems.push(`${path}: missing in Hindi`);
  else if (SAME.test(en) ? hi !== en && !HINDI.test(hi) : !HINDI.test(hi)) problems.push(`${path}: not in Hindi: ${hi}`);
}

compare(STRINGS.en, STRINGS.hi, "STRINGS");
compare(LANDING.en, LANDING.hi, "LANDING");
for (const [route, page] of Object.entries(PAGES)) compare(page.en, page.hi, `PAGES ${route}`);
for (const e of EXAMPLES) { compare(e.label.en, e.label.hi, `EXAMPLES ${e.id}.label`); compare(e.expected.en, e.expected.hi, `EXAMPLES ${e.id}.expected`); }

const golden = JSON.parse(readFileSync(new URL("../../../asli-backend/tests/engine/golden.json", import.meta.url), "utf8"));
const sentences = new Set();
for (const r of Object.values(golden)) {
  for (const s of [r.summary, r.data_notice, r.disclaimer, ...(r.contradictions ?? []), ...r.not_checked, ...(r.upi_signals ?? []).map((u) => u.note), ...r.wording.map((w) => w.reason)]) sentences.add(s);
  for (const c of r.results) { sentences.add(c.explanation); sentences.add(c.limits); if (c.evidence) sentences.add(c.evidence.source); }
}
sentences.delete(null);
for (const s of sentences) if (!HINDI.test(toHindi(s) ?? "")) problems.push(`no Hindi for the engine's sentence: ${s}`);

const src = new URL("../src/", import.meta.url);
const code = readdirSync(src, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/(i18n|landingCopy)\.ts$/.test(f)).map((f) => readFileSync(new URL(f.replaceAll("\\", "/"), src), "utf8")).join("\n");
for (const [name, words] of [["STRINGS", STRINGS.en], ["STRINGS.errors", STRINGS.en.errors], ["LANDING", LANDING.en]]) {
  for (const key of Object.keys(words)) if (!new RegExp(`\\.${key}\\b`).test(code) && key !== "tip") problems.push(`${name}.${key}: not used anywhere in src/`);
}

if (problems.length) {
  console.error(`${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`OK: ${texts} texts and ${sentences.size} engine sentences are in English and Hindi.`);
