# API (v1)

Base: `http://127.0.0.1:8000` on your computer, the site's own address on Cloudflare. JSON only.
Interactive docs at `/docs` (FastAPI only, switched off in production).
Every response carries `X-Request-Id`. Errors always look like:
`{"error": {"status": 429, "code": "rate_limited", "message": "...", "request_id": "..."}}`

| Method | Path | Limit (per IP and minute) | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | none | Is it up, and which lists does it hold |
| GET | `/v1/sources` | none | What data the checks use, sample flag, dates, and whether screenshots can be read |
| POST | `/v1/check` | 10 | Check pasted text |
| POST | `/v1/check/image` | 5 | Check a screenshot (multipart `file`, optional `store_with_consent`) |
| GET | `/v1/checks/{id}` | 20 | Open a saved check (header `X-Access-Token`) |
| DELETE | `/v1/checks/{id}` | 20 | Delete a saved check (header `X-Access-Token`), answers `{"deleted": true}` |
| POST | `/v1/admin/datasets/reload` | 5 | Reload `sebi` or `nse` from the file set on the server (header `X-Admin-Key`) |
| POST | `/v1/admin/purge-expired` | 5 | Delete expired saved checks |

## POST /v1/check

Request: `{"text": "...", "store_with_consent": false}`. At most 4,000 characters. Unknown fields are
refused, and only a real `true` counts as consent.

Response (shortened, with the sample lists):

```json
{"verdict": "warning_sign", "verdict_label": "Warning sign",
 "summary": "1 warning sign, 2 claims we can't confirm.",
 "results": [
   {"claim_type": "contact_details", "claimed": "phone", "in_message": ["9876543210"],
    "outcome": "warning", "reason_code": "CONTACT_MISMATCH",
    "explanation": "The phone in the message differs from the register entry for INH990000201. ...",
    "limits": "Advisers can have more than one number; this is a warning sign, not proof.",
    "evidence": {"source": "SEBI intermediary register (contact details)", "dataset_as_of": "2026-12-18",
                 "is_sample_data": true,
                 "record": {"reg_no": "INH990000201", "name": "SAMPLE Kiran Mehta Research", "phone": "9990000201"}}}],
 "contradictions": ["INH990000201 is in the register, but the phone in this message is not the one listed there."],
 "upi_signals": [],
 "wording": [{"kind": "guaranteed_returns", "phrases": ["Guaranteed 40% returns"],
              "reason": "Nobody can guarantee a return, and SEBI-registered advisers are not allowed to promise one."}],
 "not_checked": ["The wording, beyond a few common warning phrases. A scam can be written without any of them."],
 "data_notice": "SAMPLE DATA: the SEBI register and NSE share list on this server are small, made-up samples, ...",
 "disclaimer": "Asli compares claims with copies of official lists. ...",
 "extracted_by": "rules", "stored": null, "save_failed": false}
```

| Field | Meaning |
| --- | --- |
| `verdict` | `records_match`, `warning_sign` or `cant_confirm`. Any warning wins. A match needs every claim to match |
| `results[].claim_type` | `sebi_registration`, `contact_details`, `adviser_name` or `listed_share` |
| `results[].claimed` | A short name for the claim |
| `results[].in_message` | What the message says, value by value, so a page can mark it. Never saved |
| `results[].outcome` | `match`, `warning` or `cant_confirm` |
| `results[].limits` | What this result does **not** prove. Always show it |
| `results[].evidence` | The list, its date, whether it is a sample, and the record. `null` when no list was used |
| `contradictions` | The findings to show first, as sentences |
| `upi_signals` | `{upi_id, handle, psp, signal, note}` for each UPI ID. `signal` is `valid_suffix` or `unverified_payee`. Not part of the verdict |
| `wording` | Common scam phrases, one entry per kind: `{kind, phrases, reason}`. Not part of the verdict, and the phrases are never saved. When there are any, `verdict_label` is `Warning signs in the wording` and `summary` counts no matches: a page must lead with that, never with "Records match". Kinds: `guaranteed_returns`, `return_in_time`, `paid_group`, `joining_fee`, `urgency`, `number_after_joining`, `otp_or_screen_share` |
| `not_checked` | What was in the message but wasn't checked |
| `data_notice` | Set when a list is a sample or out of date. Always show it |
| `extracted_by` | `rules` for text, `vision_model` for a screenshot |
| `stored` | With consent: `{check_id, access_token, expires_at, note}`. The token is shown once |
| `save_failed` | `true` when saving was asked for but didn't work. The result itself still stands |

A page must render every string as text, never as HTML: `claimed`, `in_message` and names come from
untrusted messages.

## GET /v1/checks/{id}

`{"check_id", "created_at", "expires_at", "stored": {"verdict", "results": [{"claim_type", "claimed",
"outcome", "reason_code"}], "extracted_by", "wording_warning"}}`. `wording_warning` is only true or false. The message is not in it, and contact details are replaced by
`[contact details]`. A wrong token and an unknown ID get the same 404.

## GET /v1/sources

For `sebi` and for `nse`: `name`, `official_site`, `url`, `loaded`, `kind` (`sample`, `official` or `stale`),
`as_of`, `is_sample_data`, `records` (`record_count` is the same number), `stale`. Then `max_age_days` (14),
`rules`, and `image_reading` (`true` when screenshots can be read).

## Reason codes

| Claim | Codes |
| --- | --- |
| Registration number | `REGISTERED_NAME_MATCHES`, `REGISTERED_NO_NAME_GIVEN`, `REG_NO_BELONGS_TO_OTHER`, `REGISTRATION_NOT_ACTIVE`, `NOT_IN_REGISTER`, `NOT_FOUND_IN_PARTIAL_DATA`, `STATUS_UNCLEAR`, `SEBI_DATA_UNAVAILABLE` |
| Contact details | `CONTACT_MATCHES`, `CONTACT_MISMATCH`, `CONTACT_PARTLY_MATCHES` |
| Name only | `NAME_ONLY`, `NAME_NOT_FOUND`, `SEBI_DATA_UNAVAILABLE` |
| Share | `LISTED_ON_NSE`, `NOT_LISTED_ON_NSE`, `SYMBOL_NOT_FOUND`, `FUND_NOT_COVERED`, `EXCHANGE_NOT_COVERED`, `NSE_DATA_UNAVAILABLE` |
| Any list | `SAMPLE_DATA_ONLY`, `DATA_STALE` |

What leads to which: the table in ARCHITECTURE.md.

## Status codes

| Status | `code` | When |
| --- | --- | --- |
| 400 | `bad_request` | Not valid. `details` names each field and its problem, never what was sent |
| 401, 403 | `unauthorized`, `forbidden` | Admin key missing or wrong |
| 404 | `not_found` | No such address, saved check or token. Admin routes when no key is set |
| 405 | `method_not_allowed` | |
| 413 | `payload_too_large` | Over 4,000 characters, 32 KB of JSON, or 5 MB for an image |
| 415 | `unsupported_media_type` | Not a PNG, JPEG or WebP |
| 422 | `image_unreadable` | The screenshot was read, but nothing usable came back |
| 429 | `rate_limited` | `Retry-After` says how many seconds to wait |
| 500 | `internal_error` | Our fault. Look for the request ID in the log |
| 503 | `image_reading_unavailable`, `image_reading_busy`, `image_reading_failed`, `unavailable` | Screenshots switched off, model busy, model failed; database down on `/health` |

## What is different on Cloudflare

`asli-cf-worker/` gives the same answers in the same shapes, tested word for word. These things differ:

- One limit for everything: 30 checks, screenshots and saved-check requests per IP and minute. Cloudflare counts per
  location and only approximately.
- `/v1/check/image` always answers 503 `image_reading_unavailable`.
- There are no admin routes. New lists arrive with a deploy.
- When the database for saved checks is down, `/v1/checks/{id}` answers 503 `storage_unavailable`.
- A saved check without a token gets 404 instead of 400.
