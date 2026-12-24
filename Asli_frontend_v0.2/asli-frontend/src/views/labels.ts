import type { Outcome, Verdict } from "../api/types";
import type { Lang, Strings } from "../i18n";

export type Tone = "match" | "warning" | "unknown";
export const TONE: Record<Outcome | Verdict, Tone> = {
  match: "match", records_match: "match", warning: "warning", warning_sign: "warning", cant_confirm: "unknown",
};

/** The headline of a result. Warning signs in the wording come before anything the records say. */
export const headline = (verdict: Verdict, worded: boolean, S: Strings) => (worded ? S.wordingHead : S.verdictLabel[verdict]);
export const headTone = (verdict: Verdict, worded: boolean): Tone => (worded ? "warning" : TONE[verdict]);

/** The engine's own sentence (realBut in rules.js), for a saved check: only its results are kept, not its summary. */
export function realBut(results: { claim_type: string; outcome: Outcome }[]): string | null {
  for (const [kind, one, more] of [["listed_share", "The share is", "The shares are"], ["sebi_registration", "The registration is", "The registrations are"]]) {
    const found = results.filter((r) => r.claim_type === kind);
    if (found.length && found.every((r) => r.outcome === "match")) return `${found.length === 1 ? one : more} real, but that doesn't make this offer safe.`;
  }
  return null;
}

/** Three made-up tips, one for each result. The names and numbers in the first two are rows of our sample list. */
export const EXAMPLES: { id: Tone; text: string; label: Record<Lang, string>; expected: Record<Lang, string> }[] = [
  {
    id: "warning",
    text: "Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER today. Guaranteed 40% returns. Call 98765 43210",
    label: { en: "Run example: A tip with a warning sign", hi: "उदाहरण चलाएं: चेतावनी संकेत वाली टिप" },
    expected: { en: "The phone number is not the one on the register", hi: "फ़ोन नंबर रजिस्टर से मेल नहीं खाता" },
  },
  {
    id: "match",
    text: "Adviser: Asha Rao Advisory INA990000101 buy #INFY",
    label: { en: "Run example: A tip with a real NSE share", hi: "उदाहरण चलाएं: असली NSE शेयर वाली टिप" },
    expected: { en: "The share is on NSE's list", hi: "शेयर NSE की सूची में है" },
  },
  {
    id: "unknown",
    text: "Guaranteed 40% monthly returns, join now",
    label: { en: "Run example: A tip we can't confirm", hi: "उदाहरण चलाएं: जिसकी पुष्टि नहीं हो सकती" },
    expected: { en: "It has no number or name we can look up", hi: "इसमें जांचने लायक कोई नंबर या नाम नहीं" },
  },
];

// Written out here because the browser's own date formatter takes a moment to load, right when the page opens.
const MONTHS: Record<Lang, string[]> = {
  en: "Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec".split(" "),
  hi: "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split(" "),
};

/** 18 Dec 2026, or 18 दिसंबर 2026. A value that isn't a date ("Perpetual") is returned as it is. */
export function fmtDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return lang === "hi" ? "तारीख पता नहीं" : "unknown date";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[lang][d.getMonth()]} ${d.getFullYear()}`;
}

/** 9876543210 as people write it: 98765 43210. Anything that isn't an Indian mobile number is left alone. */
export function fmtPhone(value: string): string {
  const m = /^(\+?91)?([6-9]\d{4})(\d{5})$/.exec(value.replace(/[\s-]/g, ""));
  return m ? `${m[1] ? "+91 " : ""}${m[2]} ${m[3]}` : value;
}
