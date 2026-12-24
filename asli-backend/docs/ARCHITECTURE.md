# Architecture

One website and one set of rules, running in two places:

- **The public site** is a Cloudflare Worker (`asli-cf-worker/`). It serves the built website and the API. The lists
  are part of the upload, saved checks are in a D1 database.
- **This backend** is one FastAPI process with one SQLite file. It loads the lists, runs everything on a laptop
  (website included), and is the only one that can read screenshots.

Neither has accounts.

```mermaid
flowchart LR
  B[Website] -->|POST /v1/check or /v1/check/image| M[AsliMiddleware: size cap, headers, request id, log]
  M --> RL[Rate limit per IP]
  RL --> X{Input}
  X -->|text| RX[Patterns find the claims]
  X -->|image, if switched on| IMG[Clean the image] --> V[Claude: read fields only] --> RV[Check them with the same patterns]
  RX --> E[Rules decide]
  RV --> E
  E <--> DB[(SQLite: active SEBI + NSE lists)]
  E --> R[Result + evidence]
  R -->|only with consent| S[(stored_checks, 30 days)]
  L[fetch_nse, load_data, admin reload] --> DB
  DB -->|export_worker| J[data.json]
  J --> W[Cloudflare Worker: the same rules in JavaScript]
  B -->|the same API on the public site| W
  W -->|only with consent| D[(D1 stored_checks, 30 days)]
```

## Stack and alternatives

| Layer | Choice | Alternative | Why |
| --- | --- | --- | --- |
| API | FastAPI | Flask | Typed validation and OpenAPI built in |
| Database | SQLite, standard library | Postgres + ORM | Small lists that are mostly read; nothing to run for a hackathon. Move to Postgres for several instances |
| Rate limit | In-memory sliding window | Redis | One process now. Redis is needed with more than one worker |
| Finding claims | Patterns (+ optional Claude for screenshots) | A model for everything | Rules must decide, and text works offline |
| Reading screenshots | Claude | Tesseract | No system program to install. Untested live |
| Public site | Cloudflare Worker, static files, D1 | FastAPI on a server | No server to look after. The price: the rules exist in two languages |
| Website | React, built to plain HTML first | Client-only React | The page is readable before any script runs |

## What happens to a request

1. `AsliMiddleware`: request id, size cap (32 KB of JSON, 5 MB image), security headers.
2. The rate limit per IP (429 + `Retry-After`).
3. Pydantic validates. Unknown fields are refused with 400.
4. The claims are found, then `verdict.decide()` checks each one and adds them up.
5. With consent, a reduced copy is saved. If that fails, the answer is still sent, with `save_failed: true`.
6. An error at any step becomes the one JSON error shape.

## The rules

The code is the source of truth: `app/verdict.py`, and `rules.js` for the public site. "Fresh" means at most 14
days old, by India's date. "Real" means not a sample.

| Claim | Match | Warning | Can't confirm |
| --- | --- | --- | --- |
| **Registration number** | In a real, fresh register, active, and the name in the message is the registered one (`REGISTERED_NAME_MATCHES`) or no name is given (`REGISTERED_NO_NAME_GIVEN`) | Registered to another name (`REG_NO_BELONGS_TO_OTHER`); cancelled, suspended, surrendered, expired or past its end date (`REGISTRATION_NOT_ACTIVE`); missing from a complete, real, fresh register (`NOT_IN_REGISTER`) | Matches a sample row (`SAMPLE_DATA_ONLY`) or an old copy (`DATA_STALE`); missing from a sample or old copy (`NOT_FOUND_IN_PARTIAL_DATA`); a status we don't know (`STATUS_UNCLEAR`); no register loaded (`SEBI_DATA_UNAVAILABLE`) |
| **Phone, email, website**, next to a number that is in the register | Every value we can compare is the registered one (`CONTACT_MATCHES`) | For at least one kind, no value is the registered one (`CONTACT_MISMATCH`) | One value is registered and an extra one isn't (`CONTACT_PARTLY_MATCHES`); all agree, but with a sample row or an old copy |
| **Name without a number** | Never | Never | Always, because anyone can use a real name (`NAME_ONLY`, `NAME_NOT_FOUND`) |
| **Share** | In NSE's real, fresh list (`LISTED_ON_NSE`) | The message says NSE, but it's missing from the real, fresh list (`NOT_LISTED_ON_NSE`) | Only named as a BSE share (`EXCHANGE_NOT_COVERED`); a fund (`FUND_NOT_COVERED`); not found otherwise (`SYMBOL_NOT_FOUND`); a sample row or an old copy; no list loaded (`NSE_DATA_UNAVAILABLE`) |

All together: one warning makes a **Warning sign**. **Records match** needs at least one claim, and every claim
must match. Everything else is **Can't confirm**.

**Shares without a mark.** `NSE: INFY`, `#INFY` and `stock: INFY` are always read as shares. A word in capitals with
nothing in front of it counts only in a sentence with a cue such as buy, sell, stock or target, and only when NSE lists
it. So a made-up symbol with no mark is not reported.

**Wording.** `app/wording.py` and `wording.js` find common scam phrases by fixed patterns. They are listed beside the
result with a reason and never change `verdict`. They do change what is read first: `verdict_label`, the summary, the page,
the copied text, the picture and a saved check then lead with "Warning signs in the wording", without the colour of a match. Good advice such as "never share your OTP" is left alone.

## Two engines, one answer

`tests/engine/cases.json` holds 61 messages, with the lists and the date to check them against. Both engines must
reach the expected result for each, and both must produce the exact answer stored in `tests/engine/golden.json`,
word for word. After a wanted change:

```bash
ASLI_UPDATE_GOLDEN=1 pytest -q tests/test_engine_cases.py   # rewrites golden.json from the Python engine
git diff tests/engine/golden.json                            # read what changed
cd ../asli-cf-worker && node --test "test/*.test.mjs"        # the JavaScript engine must now agree
```

## Folders

`app/` (config, db, records, extract, normalize, vision, images, verdict, storage, middleware, ratelimit, errors, web,
routes/), `scripts/`, `data/sample/`, `tests/` (with `tests/engine/`), `docs/`.

## Riskiest decisions

1. The rules exist twice. The shared cases catch a difference only where there is a case for it.
2. SQLite and an in-memory limiter: fine for one process, wrong without any error message with several.
3. A different phone number is a warning: advisers may use numbers that aren't in the register.
4. Reading screenshots: a model's mistake becomes a wrong claim. Checking its answer again reduces that, but
   doesn't end it.

## Decision log

- 2026-12-18: No accounts, no login, OTP or password reset (nothing to protect per user; see AUTH.md).
- 2026-12-18: Sample data refused in production; "not found" is a warning only on complete, fresh, real lists.
- 2026-12-18: Images never touch the disk; re-encoded to PNG before any processing.
- 2026-12-23: The public site runs on Cloudflare, with the rules ported to JavaScript.
- 2026-12-24: Shared cases and exact answers hold the two engines together. They had drifted apart: the
  JavaScript one gave another answer in 18 of the first 31 cases.
- 2026-12-24: "Can't confirm" instead of a match or a warning for: an extra phone number beside the registered
  one, a status we don't know, funds, and BSE shares.
- 2026-12-24: The age of a list and the end of a registration are judged by India's date.
- 2026-12-24: A result is shown even if saving it fails.
- 2026-12-24: Cloudflare's own request logs are switched off, because they keep each visitor's IP address.
- 2026-12-24: Scam wording is pointed out, but stays outside the verdict: a phrase is not a record.
