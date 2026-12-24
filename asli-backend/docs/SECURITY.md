# Security

Threat model in one line: anonymous people send untrusted text and images; attackers want to (a) make Asli say
"Records match" for a scam, (b) exhaust or crash the service, (c) read other people's saved checks, (d) use the admin
key, (e) learn secrets or internals from errors and logs.

"Both" below means this backend and the public site on Cloudflare (`asli-cf-worker/`).

## What was asked, and what is done

| Asked | Status | Where |
| --- | --- | --- |
| Hide API keys, check settings | Done. Secrets only in environment variables, `.env` is git-ignored, `.env.example` explains every setting, the admin key is stored as a hash only. The Worker needs no secret at all | `app/config.py`, `.env.example` |
| Protect admin routes | Done. Hashed key, constant-time compare, rate-limited first, 404 when off, not in OpenAPI or CORS. None exist on Cloudflare | `app/routes/admin.py` |
| Proper authentication, people see only their data | No accounts by design (AUTH.md). A saved check needs a random ID and a random code; a wrong code gives 404. Both | `app/storage.py`, `handler.js` |
| Sanitise input, XSS | Unknown fields refused, length caps, control and zero-width characters removed; the API answers JSON only, with `nosniff` and a CSP that allows nothing. The website shows every value as text and never inserts HTML. Both | `app/schemas.py`, `app/normalize.py`, `rules.js` |
| Slow patterns (ReDoS) | Fixed on 24 Dec: a crafted 4,000-character message kept the server busy for about 250 ms, now about 1 ms. Tested | `app/extract.py` |
| Rate limiting | Every public endpoint, 429 + `Retry-After`. Cloudflare's limiter counts per location and only approximately, so it slows abuse but is not an exact cap | `app/ratelimit.py`, `wrangler.jsonc` |
| CORS | Exact allowlist, no credentials, wildcard refused in production. The website shares the API's address, so it needs none | `app/main.py`, `app/config.py` |
| Security headers | See below. Both | `app/middleware.py`, `handler.js`, the website's `public/_headers` |
| Debug mode off | `debug=False`; `/docs` and OpenAPI off in production, absent on Cloudflare | `app/main.py` |
| Dependencies | Pinned, 8 direct ones here; the Worker has none | `requirements.txt` |
| Exposed files | Only the built website is served: three pages, `/assets`, and pictures or text files at the top level. Paths outside it, dotfiles and `data.json` give 404 (tested). An admin reload can't take a path from the request | `app/web.py`, tests |
| Database | Parameterised SQL only; foreign keys and CHECK constraints; the file is outside every served path. Both | `app/db.py`, `app/records.py` |
| Hash passwords | There are none. Codes and the admin key are long random values, so SHA-256 is right for them; passwords would need argon2id | `app/storage.py` |
| Leaked secrets in git | All commits up to 24 Dec 2026 searched for common key formats: none found. (One text in a library's packed code in the first commit looks like a key and isn't.) `gitleaks` was not run, it isn't installed here | |
| Untrusted images | Real file type checked, 5 MB, 25 million pixels (decompression bombs), only the PNG, JPEG and WebP readers are allowed, re-encoded to PNG (drops location data and hidden content), never written to disk | `app/images.py` |
| Prompt injection | The model can only fill fixed fields, the fields are checked again with patterns, and rules decide | `app/vision.py` |
| Error handling | One JSON shape, no stack traces, no echo of the input, a request id for support. Both | `app/errors.py`, `handler.js` |
| Logging | JSON, no messages, IP addresses only as a salted hash (here) or not at all (Cloudflare, whose own request logs are switched off), secret-named fields removed | `app/logging_conf.py`, `handler.js`, `wrangler.jsonc` |
| "Make no mistakes" | Can't be promised. Tests and audits lower the risk; they don't prove that nothing is wrong. Get a human review before launch | |

## Headers

| Header | Value |
| --- | --- |
| `Content-Security-Policy`, API | `default-src 'none'; frame-ancestors 'none'` |
| `Content-Security-Policy`, pages | Scripts, fonts, pictures and connections only from the site itself; no plug-ins, no `<base>`, no form targets, no framing. `style-src` has `'unsafe-inline'`, because the styles are built into the page for speed |
| `Strict-Transport-Security` | Always on Cloudflare; here only with `ASLI_ENV=production` |
| `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | `nosniff`, `DENY`, `no-referrer`, camera, microphone and location off |
| `Cache-Control` | API `no-store`, pages `no-cache`, `/assets/*` a year (their names change with their content), a missing file `no-store` |

The page CSP is written in three places that must stay the same: `app/middleware.py`, `handler.js` and the website's
`public/_headers`. Tests on both sides compare them.

## Audit results, 24 Dec 2026

Windows 11, Python 3.14.7, Node 24.

- `pytest -q`: 143 passed. `node --test` in the Worker: 60 passed.
- `bandit -q -r app scripts`: no issues. One line is marked `# nosec B310` after review: the `urlopen` in
  `scripts/fetch_nse.py` uses a fixed `https://` address, a 50 MB cap and a timeout.
- `npm audit` for the website: 0 vulnerabilities.
- `pip-audit -r requirements.txt`: **1 finding, no fixed version yet.** Pillow 13.0.0, CVE-2026-137940: an integer
  division in Pillow's `ImageMath` can crash the program with a crafted TIFF. It can't be reached here: TIFF files are
  refused before Pillow reads them, its TIFF reader is not allowed, and nothing uses `ImageMath`. Until there is a
  fix, `pip-audit -r requirements.txt --ignore-vuln CVE-2026-137940` shows whether anything *new* turned up. Update
  Pillow as soon as a fixed version exists, and then drop the exception.

## Not done here

Alerts and monitoring, a real restore test of a backup, a rate limit across several processes, and a review by someone
outside the team. HTTPS comes from Cloudflare on the public site; a server of your own needs it at its proxy.
