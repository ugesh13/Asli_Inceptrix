import type { ClaimResult, ClaimType } from "../api/types";
import type { Lang, Strings } from "../i18n";
import type { IconName } from "../ui/Icon";
import { fmtDate, fmtPhone } from "./labels";

export const CLAIM_ICON: Record<ClaimType, IconName> = { sebi_registration: "id", adviser_name: "person", contact_details: "phone", listed_share: "chart" };

const DATES = new Set(["valid_until", "listing_date"]);
/** One value of a record as text. A register entry can hold two phone numbers, separated by ";". */
export function fieldValues(key: string, value: unknown, lang: Lang): string[] {
  if (value === null || value === undefined || value === "") return [];
  if (key === "phone") return String(value).split(";").map((v) => fmtPhone(v.trim())).filter(Boolean);
  return [DATES.has(key) ? fmtDate(String(value), lang) : String(value)];
}

/** The records behind a claim: one register or share-list row, or up to three people with the same name. */
export function recordsOf(r: ClaimResult): Record<string, unknown>[] {
  const rec = r.evidence?.record;
  if (!rec) return [];
  return Array.isArray(rec.matches) ? (rec.matches as Record<string, unknown>[]) : [rec];
}

/** What the message says beside what the list says, so a person can see the difference for themselves. */
export function compareSides(r: ClaimResult, S: Strings, lang: Lang): { said: string[]; label: string; found: string[] | null } {
  const e = r.evidence, sample = !!e?.is_sample_data, share = r.claim_type === "listed_share";
  const label = share ? (sample ? S.inSampleNse : S.inNse) : sample ? S.inSampleRegister : S.inRegister;
  const said = (r.in_message ?? [r.claimed]).map((v) => (r.claim_type === "contact_details" ? fmtPhone(v) : v));
  if (!e) return { said, label, found: null };
  const rec = recordsOf(r)[0];
  if (!rec) return { said, label, found: [] };
  const get = (...keys: string[]) => keys.flatMap((k) => fieldValues(k, rec[k], lang));
  if (share) return { said, label, found: get("symbol", "company_name") };
  if (r.claim_type === "adviser_name") return { said, label, found: recordsOf(r).map((m) => `${m.name}, ${m.reg_no}`) };
  if (r.claim_type === "contact_details") {
    const kinds = ["phone", "email", "website"], differ = r.claimed.split(", ").filter((k) => kinds.includes(k)); // or "contact details", when they agree
    return { said, label, found: get(...(differ.length ? differ : kinds)) };
  }
  const why = r.reason_code === "REGISTRATION_NOT_ACTIVE" || r.reason_code === "STATUS_UNCLEAR"
    ? (["status", "valid_until"] as const).flatMap((k) => fieldValues(k, rec[k], lang).map((v) => `${S.field[k]}: ${v}`)) : [];
  return { said, label, found: [...get("reg_no", "name"), ...why] };
}
