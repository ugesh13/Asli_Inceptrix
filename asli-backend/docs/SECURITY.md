# Security

Threat model in one line: anonymous internet users send untrusted text and images; attackers want to
(a) make Asli say "Records match" for a scam, (b) exhaust or crash the service, (c) read others' stored
checks, (d) use the admin key, (e) get secrets or internals from errors and logs.

## Your request, mapped to what was done (adapted to a backend with no accounts)

| Asked | Status | Where |
|---|---|---|
| Hide API keys / check env vars | Done. Only env vars; `.env` git-ignored; `.env.example` documents all; admin key stored as hash only | `app/config.py`, `.env.example` |
| Protect admin routes | Done. Hashed key, constant-time compare, rate-limited first, 404 when off, not in OpenAPI or CORS | `app/routes/admin.py` |
| Proper authentication / users see only their data | No accounts by design (AUTH.md). Stored checks need an unguessable id + token; wrong token = 404 | `app/storage.py` |
| Sanitize input / XSS | Strict Pydantic (`extra="forbid"`), length caps, control/zero-width stripping; API returns JSON only with `nosniff` and CSP `default-src 'none'`. The frontend must render as text | `app/schemas.py`, `app/normalize.py` |
| Rate limiting | Done on every public endpoint; stricter on image and admin; 429 + Retry-After | `app/ratelimit.py` |
| Secure endpoints / CORS | Exact-origin allowlist, no credentials, wildcard refused in production | `app/main.py`, `app/config.py` |
| Security headers | nosniff, DENY framing, no-referrer, CSP, Permissions-Policy, CORP, no-store, HSTS in production, Server header removed | `app/middleware.py` |
| Debug mode off | `debug=False`; `/docs` and OpenAPI off in production | `app/main.py` |
| Update dependencies / remove unneeded | Pinned latest at build time; 8 runtime deps; pip-audit clean (see below) | `requirements.txt` |
| Exposed files | No static file serving; admin reload can't take a path from the request (tested) | tests |
| Secure database | Parameterised SQL only; FKs, CHECK constraints; DB file outside any served path | `app/db.py`, `app/records.py` |
| Hash passwords | No passwords exist. Tokens and admin key are SHA-256 hashed (high-entropy secrets, so a fast hash is appropriate; passwords would need argon2id) | `app/storage.py` |
| Git history for leaked secrets | The zip has no git history. A scan of the files for key patterns found none (see below). Run `gitleaks detect` once you put it in git | — |
| Untrusted images | Magic-byte check, size cap, pixel cap (decompression bomb), verify, re-encode to PNG (strips EXIF, kills polyglots), never written to disk | `app/images.py` |
| Prompt injection | Model returns a fixed schema only, fields re-validated by regex, rules decide | `app/vision.py` |
| Error handling 400/401/403/404/429/500 | One JSON shape, no stack traces, no echo of input, request id for support | `app/errors.py`, `app/middleware.py` |
| Logging | JSON, no bodies, salted IP hash, secret-named fields redacted | `app/logging_conf.py` |
| "Make no mistakes" | Not promisable. Tests and audits reduce risk; they do not prove absence of bugs. Get a human review before launch | — |

## Audit results (run 18 Dec 2026 in the build sandbox)
- `pytest -q`: 55 passed.
- `pip-audit -r requirements.txt`: "No known vulnerabilities found" (also for the full dev environment).
- `bandit -q -r app scripts`: 1 Medium (B310 `urlopen` in `scripts/fetch_nse.py`). Reviewed: fixed
  `https://` URL constant, size-capped read, timeout. Accepted.

## Deployment gates not done here
HTTPS/TLS (do at the proxy), alerting and monitoring, a real backup restore test, multi-instance rate
limiting, a third-party review. Pre-deployment checklist items about login, password reset and user
isolation are not applicable while there are no accounts.
