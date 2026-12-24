# Auth decision

**Decision: no user accounts in v1.** There is no sign-up, login, OTP or password reset.

Why: the deck promises "no accounts or chat storage without consent". Without accounts there are no passwords to
hash, no reset tokens to expire, and no user data to keep apart. A login added only to tick a checklist would add
attack surface, and one more step to a "forward before you pay" tool.

What protects what instead:

| Surface | Protection |
| --- | --- |
| `POST /v1/check`, `/v1/check/image` | Public by design. Limits per IP, size caps, strict validation |
| A saved check (only with consent) | A random ID (UUID4) and a random 256-bit code. The code is shown once and stored only as a SHA-256 hash (this backend compares it in constant time, the Worker looks up ID and hash together). A wrong code and an unknown ID both give 404, so nobody can find out which IDs exist. Rate-limited |
| Admin routes (this backend only) | One operator key in the header `X-Admin-Key`; only its SHA-256 hash is in the settings. Rate-limited *before* the key check, 404 when no key is set, not allowed for browsers from other sites (CORS), not in the API docs |

**On Cloudflare** there are no admin routes at all. New lists arrive with a deploy, and a deploy needs the
Cloudflare account.

**In the browser** the code of a saved check stays in memory. It is only kept on the device when the person chooses
"Remember on this device", and it is never put in a web address or a log.

**If accounts are added later** (family alerts, partner API): use a managed provider or a vetted library; argon2id or
bcrypt for any passwords; stricter limits for `POST /login`, `/signup`, `/otp/verify` and `/password-reset` (for
example 5 per minute per IP and per account); reset tokens that work once, for 30 minutes, and end when the password
changes; every query checked against the signed-in user's id, with tests that swap ids (IDOR). Partner API: one hashed
key per partner, with a scope and its own quota.
