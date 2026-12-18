# Architecture / TRD

Modular monolith. One FastAPI process, one SQLite file. No accounts.

```mermaid
flowchart LR
  C[Client: web app later] -->|POST /v1/check or /v1/check/image| M[AsliMiddleware: body cap, headers, request id, log]
  M --> RL[Rate limit per IP]
  RL --> X{Input}
  X -->|text| RX[Regex extractor]
  X -->|image| IMG[Sanitise image] --> V[Claude: extract fields only] --> RV[Re-validate with regex]
  RX --> E[Verdict rules]
  RV --> E
  E <--> DB[(SQLite: active SEBI + NSE datasets)]
  E --> R[Verdict + evidence]
  R -->|only if store_with_consent| S[(stored_checks, 30-day TTL)]
  L[Loader scripts / admin reload] --> DB
```

## Stack and rejected alternatives
| Layer | Choice | Alternative rejected | Why |
|---|---|---|---|
| API | FastAPI | Flask | Typed validation and OpenAPI built in |
| DB | SQLite + stdlib sqlite3 | Postgres + ORM | Read-mostly small lists; zero ops for a hackathon. Move to Postgres if multi-instance |
| Rate limit | In-memory sliding window | Redis | One process now. Redis needed with >1 worker (deck lists Redis as planned) |
| Extraction | Regex (+ optional Claude vision) | LLM for everything | Rules must decide; text path works offline |
| OCR | Claude vision | Tesseract | No system binary to install; better on WhatsApp screenshots. Untested live |

## App flow (backend view)
1. Request enters `AsliMiddleware`: request id, size cap (32 KB JSON, 5 MB image), security headers.
2. Route dependency applies the per-IP rate limit (429 + Retry-After).
3. Pydantic validates (unknown fields → 400).
4. Extract claims → `verdict.decide()` → per-claim checks → aggregate.
5. Optional consented storage → JSON response. Errors at any step → one JSON error shape.

## Verdict rules (summary; code is the source of truth)
| Claim | Match | Warning | Can't confirm |
|---|---|---|---|
| SEBI reg no | In register, active, name (if given) matches, data fresh | Name differs; status cancelled/suspended/expired; not in a complete fresh real list | Data unavailable, sample-not-found, stale |
| Contact details (with reg no) | Phone/e-mail/site agree with register | Any compared field differs | (no result if nothing comparable) |
| Name only | never | never | Always (names can be copied) |
| NSE share | Symbol listed, data fresh | "NSE: X" claimed but not listed in a complete fresh real list | BSE share, data unavailable, not found in partial data, stale |
Aggregate: any warning → Warning sign; all match (≥1) → Records match; else Can't confirm.

## Folder structure
`app/` (config, db, records, extract, vision, images, verdict, storage, middleware, ratelimit, errors, routes/), `scripts/`, `data/sample/`, `tests/`, `docs/`.

## Riskiest decisions
1. SQLite + in-memory limiter: fine for one instance; breaks silently if scaled to several workers.
2. Contact mismatch as a warning: advisers may use numbers not in the register → false warnings.
3. Vision extraction: model mistakes become wrong claims; mitigated by re-validation, not eliminated.

## Decision log
- 2026-12-18: No accounts, no login/OTP/password reset (nothing to protect per user; see AUTH.md).
- 2026-12-18: Sample data refused in production; "not found" is a warning only on complete fresh real lists.
- 2026-12-18: Images never touch disk; re-encoded to PNG before any processing.
