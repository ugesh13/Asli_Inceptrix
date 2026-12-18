# Auth decision

**Decision: no user accounts in v1.** No signup, login, OTP or password reset endpoints exist.

Why: the deck promises "no accounts or chat storage without consent". With no accounts there are no
passwords to hash, no reset tokens to expire, and no user data to isolate. Adding login only to tick a
checklist would add attack surface and friction to a "forward before you pay" tool.

What protects what instead:
| Surface | Protection |
|---|---|
| `POST /v1/check`, `/v1/check/image` | Public by design. Per-IP rate limits, size caps, strict validation |
| Stored check (opt-in) | Unguessable UUID4 + 256-bit random access token shown once, stored only as SHA-256, compared in constant time; wrong token and unknown id both give 404 (no enumeration); rate-limited |
| Admin routes | Single operator key in header `X-Admin-Key`, only its SHA-256 lives in env; rate-limited *before* the key check; 404 when not configured; not exposed via CORS; hidden from OpenAPI |

**If accounts are added later** (family alerts, partner API): use a managed provider or vetted library;
argon2id/bcrypt for any passwords; rate-limit `POST /login`, `/signup`, `/otp/verify`, `/password-reset`
at stricter limits (e.g. 5/min/IP and per account); reset tokens single-use, 30-minute expiry, invalidated
on password change; authorise every query by the authenticated user id and test ID-swapping (IDOR).
Partner API: per-partner API keys (hashed), scoped, with per-key quotas.
