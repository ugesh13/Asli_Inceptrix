import type { CheckResponse, Outcome } from "../api/types";

/** A stretch of the message. `claim` is the number of the result it belongs to, or "upi" for a UPI ID. */
export interface Piece { text: string; claim?: number | "upi"; outcome?: Outcome }

const INVISIBLE = /[\u00AD\u061C\u180E\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]/g;
const INDIC_DIGIT = /[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g;

/** The message the way the rule engine reads it: see clean_text() in asli-backend/app/normalize.py. */
export function asRead(message: string): string {
  return message.normalize("NFKC").replace(INVISIBLE, "")
    .replace(/\r\n|[\r\v\f\u0085\u2028\u2029]/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000E-\u001F\u007F-\u009F\u1680]/g, " ")
    .replace(INDIC_DIGIT, (c) => String((c.charCodeAt(0) - 0x966) % 0x80));
}

/**
 * Finds a value again although the engine dropped its spaces, hyphens and capitals ("INA 990000101", "98765-43210").
 * Only Latin letters and digits count as "part of a longer word", as in the engine, so Hindi text may touch a number.
 */
function finder(value: string): RegExp | null {
  const chars = [...value.replace(/[\s-]+/g, "")].map((c) => c.replace(/[$()*+./?[\\\]^{|}]/, "\\$&"));
  if (!chars.length) return null;
  return new RegExp(`(?<![A-Za-z0-9])${chars.join("[\\s\\-]*")}(?![A-Za-z0-9])`, "giu");
}

/** Cuts the message into plain and marked stretches. Marks never overlap; a warning wins over a match. */
export function markUp(message: string, res: Pick<CheckResponse, "results" | "upi_signals">): Piece[] {
  const text = asRead(message);
  const rank: Record<string, number> = { warning: 0, cant_confirm: 1, match: 2, upi: 3 };
  const found: { start: number; end: number; claim: number | "upi"; outcome?: Outcome }[] = [];
  const look = (value: string, claim: number | "upi", outcome?: Outcome) => {
    const re = finder(value);
    if (re) for (const m of text.matchAll(re)) found.push({ start: m.index, end: m.index + m[0].length, claim, outcome });
  };
  res.results.forEach((r, i) => r.in_message?.forEach((v) => look(v, i, r.outcome)));
  res.upi_signals?.forEach((u) => look(u.upi_id, "upi"));
  found.sort((a, b) => a.start - b.start || b.end - a.end || rank[a.outcome ?? "upi"] - rank[b.outcome ?? "upi"]);

  const pieces: Piece[] = [];
  let at = 0;
  for (const f of found) {
    if (f.start < at) continue;
    if (f.start > at) pieces.push({ text: text.slice(at, f.start) });
    pieces.push({ text: text.slice(f.start, f.end), claim: f.claim, outcome: f.outcome });
    at = f.end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}

/** The start of a long message, never cutting through a mark. Returns the same list when it is short enough. */
export function shorten(pieces: Piece[], limit: number): Piece[] {
  let used = 0;
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (used + p.text.length > limit) {
      if (p.claim !== undefined) return i === pieces.length - 1 ? pieces : pieces.slice(0, i + 1);
      const cut = p.text.slice(0, limit - used).replace(/\S*$/, "").trimEnd();
      return [...pieces.slice(0, i), { text: `${cut || p.text.slice(0, limit - used)}…` }];
    }
    used += p.text.length;
  }
  return pieces;
}
