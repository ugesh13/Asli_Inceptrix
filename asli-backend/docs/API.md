# API (v1)

Base: `http://127.0.0.1:8000`. JSON only. Interactive docs at `/docs` (disabled in production).
Every response carries `X-Request-Id`. Errors always look like:
`{"error": {"status": 429, "code": "rate_limited", "message": "...", "request_id": "..."}}`

| Method | Path | Limit (per IP/min) | Purpose |
|---|---|---|---|
| GET | `/health` | none | Liveness/readiness + dataset dates |
| GET | `/v1/sources` | none | What data the checks use, sample flag, as-of dates |
| POST | `/v1/check` | 10 | Check pasted text |
| POST | `/v1/check/image` | 5 | Check a screenshot (multipart `file`, optional `store_with_consent`) |
| GET | `/v1/checks/{id}` | 20 | Access a stored check (header `X-Access-Token`) |
| DELETE | `/v1/checks/{id}` | 20 | Delete a stored check (header `X-Access-Token`) |
| POST | `/v1/admin/datasets/reload` | 5 | Reload `sebi` or `nse` from server-configured file (header `X-Admin-Key`) |
| POST | `/v1/admin/purge-expired` | 5 | Delete expired stored checks |

### POST /v1/check
Request: `{"text": "...", "store_with_consent": false}` (unknown fields rejected).
Response (abridged):
```json
{"verdict": "warning_sign", "verdict_label": "Warning sign", "summary": "1 warning, 2 match, 0 can't confirm.",
 "results": [{"claim_type": "sebi_registration", "claimed": "INH990000201", "outcome": "match",
   "reason_code": "REGISTERED_NAME_MATCHES", "explanation": "...", "limits": "...",
   "evidence": {"source": "SEBI intermediary register", "dataset_as_of": "2026-12-18", "is_sample_data": true, "record": {...}}}],
 "not_checked": ["Payee (UPI ID): not checked in version 1 ..."], "data_notice": "SAMPLE DATA: ...",
 "disclaimer": "...", "extracted_by": "rules", "stored": null}
```
With consent, `stored` = `{check_id, access_token, expires_at, note}`; the token is shown once.

Reason codes: `REGISTERED_NAME_MATCHES`, `REGISTERED_NO_NAME_GIVEN`, `REG_NO_BELONGS_TO_OTHER`,
`REGISTRATION_NOT_ACTIVE`, `NOT_IN_REGISTER`, `NOT_FOUND_IN_PARTIAL_DATA`, `DATA_STALE`,
`SEBI_DATA_UNAVAILABLE`, `CONTACT_MISMATCH`, `CONTACT_MATCHES`, `NAME_ONLY`, `NAME_NOT_FOUND`,
`LISTED_ON_NSE`, `NOT_LISTED_ON_NSE`, `SYMBOL_NOT_FOUND`, `EXCHANGE_NOT_COVERED`, `NSE_DATA_UNAVAILABLE`.

Status codes used: 200, 400 (validation), 401/403 (admin key), 404, 405, 413 (too large), 415 (not an image),
422 (image unreadable), 429 (rate limit, with `Retry-After`), 500, 503 (screenshot reading off/unavailable, DB down on /health).

The frontend must render all strings as text (never as HTML): `claimed` and names come from untrusted input.
