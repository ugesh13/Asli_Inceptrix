import type { Verdict } from "../api/types";

/** A saved check that this browser remembers, because the person asked it to. */
export interface SavedEntry { check_id: string; access_token: string; verdict: Verdict; /** there were warning signs in the wording */ worded?: boolean; created_at: string; expires_at: string }

const KEY = "asli_saved_history";
const MAX = 20;
// Entries written before v5 hold the English label instead of the verdict.
const OLD_LABEL: Record<string, Verdict> = { "Records match": "records_match", "Warning sign": "warning_sign", "Can't confirm": "cant_confirm" };

function write(list: SavedEntry[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); return true; } catch { return false; }
}

/** What this browser remembers. Drops checks the server has deleted by now and anything it can't read. */
export function loadHistory(): SavedEntry[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(all)) return [];
    const list = (all as (SavedEntry & { verdict_label?: string })[])
      .filter((e) => typeof e?.check_id === "string" && typeof e.access_token === "string" && new Date(e.expires_at).getTime() > Date.now())
      .map(({ verdict_label, ...e }) => ({ ...e, verdict: e.verdict ?? OLD_LABEL[verdict_label ?? ""] ?? "cant_confirm" }));
    if (list.length !== all.length) write(list);
    return list;
  } catch {
    return [];
  }
}

/** False when the browser refused, for example in private browsing. */
export const addHistory = (entry: SavedEntry): boolean => write([entry, ...loadHistory().filter((e) => e.check_id !== entry.check_id)]);
export const removeHistory = (checkId: string): boolean => write(loadHistory().filter((e) => e.check_id !== checkId));
