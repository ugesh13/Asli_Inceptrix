import type { CheckResponse, Evidence } from "../api/types";
import { inLang } from "../api/hindi.ts";
import { STRINGS, type Lang } from "../i18n.ts";
import { fmtDate, headline } from "./labels.ts";

/** The lists this result was compared with, each one once: "SEBI register: sample data, 18 Dec 2026". */
export function listsUsed(res: CheckResponse, lang: Lang): string[] {
  const S = STRINGS[lang];
  const seen = new Map<string, string>();
  for (const e of res.results.map((r) => r.evidence).filter((e): e is Evidence => e !== null)) {
    const name = e.source.startsWith("SEBI") ? S.sourceSebiLabel : e.source.startsWith("NSE") ? S.sourceNseLabel : e.source;
    seen.set(name, `${name}: ${e.is_sample_data ? `${S.shareSample}, ` : ""}${fmtDate(e.dataset_as_of, lang)}`);
  }
  return [...seen.values()];
}

/** WhatsApp turns "evil.com" into a link. A space after each full stop keeps words from the tip as plain text. */
const unlinked = (s: string) => s.replace(/\.(?=\S)/g, ". ");

/**
 * The result as text for a chat. It never holds the access token, the message, or a phone number, email,
 * UPI ID or link from it: passing those on would help the person who sent the tip.
 */
export function shareText(res: CheckResponse, lang: Lang, site: string, today: string): string {
  const S = STRINGS[lang];
  const stop = lang === "hi" ? "।" : ".";
  const claims = res.results.map((r) => {
    const what = r.claim_type === "contact_details" ? "" : ` ${unlinked(r.claimed)}`;
    return `• ${S.claimType[r.claim_type]}${what}: ${S.outcomeWord[r.outcome]}${stop} ${unlinked(inLang(r.explanation, lang))}`;
  });
  const wording = res.wording ?? []; // the reasons only: the phrases are the sender's words
  const lists = listsUsed(res, lang);
  return [
    S.shareHead(fmtDate(today, lang)),
    `${headline(res.verdict, wording.length > 0, S)}${stop} ${inLang(res.summary, lang)}`,
    claims.join("\n"),
    wording.length ? [`${S.wordingTitle(wording.length)}:`, ...wording.map((w) => `• ${inLang(w.reason, lang)}`)].join("\n") : "",
    lists.length ? `${S.shareLists}: ${lists.join("; ")}` : "",
    res.data_notice ? inLang(res.data_notice, lang) : "",
    inLang(res.disclaimer, lang),
    `${S.shareYours} ${site}`,
  ].filter(Boolean).join("\n\n");
}
