// Contract with the Asli API. Mirrors asli-backend/app/schemas.py and asli-cf-worker/rules.js, which give the
// same answers. If the API changes, change this file first, then the UI.

export type Outcome = "match" | "warning" | "cant_confirm";
export type Verdict = "records_match" | "warning_sign" | "cant_confirm";
export type ClaimType = "sebi_registration" | "adviser_name" | "listed_share" | "contact_details";

export interface Evidence {
  source: string;
  dataset_as_of: string | null;   // YYYY-MM-DD
  is_sample_data: boolean;
  record: Record<string, unknown> | null; // fields vary by source; render as a definition list, as TEXT
}

export interface ClaimResult {
  claim_type: ClaimType;
  claimed: string;                // UNTRUSTED (comes from the scam message). Render as text only.
  /** The values in the message this result is about, e.g. ["INH990000201", "Kiran Mehta Research"]. UNTRUSTED. */
  in_message?: string[];
  outcome: Outcome;
  reason_code: string;            // e.g. REG_NO_BELONGS_TO_OTHER (see docs/API.md for the full list)
  explanation: string;
  limits: string;
  evidence: Evidence | null;
}

export interface StoredInfo {
  check_id: string;               // UUID4
  access_token: string;           // shown ONCE; never store in localStorage without asking
  expires_at: string;             // ISO timestamp
  note: string;
}

export interface UpiSignal {
  upi_id: string;
  handle: string;
  psp: string;
  signal: "valid_suffix" | "unverified_payee";
  note: string;
}

/** Common scam phrases of one kind. Shown beside the result; never part of the verdict. The phrases are never stored. */
export interface WordingFlag {
  kind: string;                   // e.g. guaranteed_returns (see docs/API.md)
  phrases: string[];              // UNTRUSTED: words from the message
  reason: string;
}

export interface CheckResponse {
  verdict: Verdict;
  verdict_label: "Warning signs in the wording" | "Records match" | "Warning sign" | "Can't confirm";
  summary: string;
  results: ClaimResult[];
  contradictions?: string[];
  upi_signals?: UpiSignal[];
  wording?: WordingFlag[];
  not_checked: string[];
  data_notice: string | null;     // shown prominently whenever present
  disclaimer: string;
  extracted_by: "rules" | "vision_model";
  stored: StoredInfo | null;
  /** true when the person asked to save the check but the server could not */
  save_failed?: boolean;
}

export interface ApiErrorBody {
  error: {
    status: number;               // 400 401 403 404 405 413 415 422 429 500 503
    code: string;                 // e.g. rate_limited, payload_too_large, image_reading_unavailable
    message: string;              // safe to show
    request_id: string | null;    // show as "Reference: …" so the team can find the log line
    details?: { field: string; problem: string }[];
  };
}

export interface DatasetView {
  loaded: boolean;
  kind?: "official" | "sample" | "stale";
  as_of?: string;
  is_sample_data?: boolean;
  records?: number;
  record_count?: number;
  stale?: boolean;
  url?: string | null;
}

export interface SourcesResponse {
  sebi: DatasetView & { name: string; official_site: string };
  nse: DatasetView & { name: string; official_site: string };
  /** a list older than this can no longer confirm anything */
  max_age_days?: number;
  rules: string;
  /** false when this server cannot read screenshots, so the UI can say so before an upload */
  image_reading?: boolean;
}

export interface StoredCheck {
  check_id: string;
  created_at: string;
  expires_at: string;
  stored: { verdict: Verdict; results: { claim_type: ClaimType; claimed: string; outcome: Outcome; reason_code: string }[]; extracted_by: string; wording_warning?: boolean /* missing in checks saved before 24 Dec 2026 */ };
}

// Endpoints (base URL from VITE_API_BASE; by default the same address as the page)
// POST   /v1/check          JSON {text: string (1..4000 chars), store_with_consent: boolean}  -> CheckResponse
// POST   /v1/check/image    multipart: file (png/jpeg/webp, <5 MB), store_with_consent ("true"/"false") -> CheckResponse
// GET    /v1/checks/{id}    header X-Access-Token -> StoredCheck | 404
// DELETE /v1/checks/{id}    header X-Access-Token -> {deleted: true} | 404
// GET    /v1/sources        -> SourcesResponse
// GET    /health            -> {status, db, datasets}
// 429 responses carry a Retry-After header (seconds). Unknown JSON fields are rejected with 400.
