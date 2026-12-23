import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/i18n.ts", import.meta.url), "utf8");
const enBlock = src.match(/  en: \{([\s\S]*?)\n  \},\n  hi: \{/)?.[1] ?? "";
const hiBlock = src.match(/  hi: \{([\s\S]*?)\n  \},\n\};/)?.[1] ?? "";

const keys = (block) => [...block.matchAll(/^    ([a-zA-Z0-9_]+):/gm)].map((m) => m[1]);
const enKeys = new Set(keys(enBlock));
const hiKeys = new Set(keys(hiBlock));

const missingInHi = [...enKeys].filter((k) => !hiKeys.has(k));
const missingInEn = [...hiKeys].filter((k) => !enKeys.has(k));

console.log(`EN keys: ${enKeys.size}, HI keys: ${hiKeys.size}`);
if (missingInHi.length || missingInEn.length) {
  console.error("Missing in HI:", missingInHi);
  console.error("Missing in EN:", missingInEn);
  process.exit(1);
}
console.log("All i18n keys match between EN and HI.");
