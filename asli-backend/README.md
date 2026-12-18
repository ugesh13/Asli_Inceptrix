# Asli backend: early prototype

> **EARLY PROTOTYPE, NOT REFINED, NOT THE FINAL PRODUCT.** Built for Inceptrix 3.0 Round 1 and to be
> upgraded during the 24-hour finals (19–20 Feb 2027). Backend only; no frontend yet.
> **The bundled data is a made-up SAMPLE**, not real SEBI or NSE records.

Asli checks the claims in an investment tip against official lists and returns one of three verdicts,
claim by claim, with the evidence:

| Verdict | Meaning |
|---|---|
| **Records match** | Every claim we could check agrees with the official list. *Not a safety guarantee.* |
| **Warning sign** | At least one claim contradicts the records. *A warning, not proof of fraud.* |
| **Can't confirm** | A lookup failed, data is missing or stale, or there was nothing to check. |

Version 1 scope: one input (pasted text, or a screenshot if enabled) and two lookups (SEBI intermediary
register, NSE listed equities). Fixed rules decide. A model, if switched on, only reads screenshots.

## Run it (2 minutes)

```bash
python3 -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --no-server-header         # http://127.0.0.1:8000/docs
pytest -q                                                 # 55 tests
```

```bash
curl -s -X POST http://127.0.0.1:8000/v1/check -H 'Content-Type: application/json' \
  -d '{"text":"Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER. Call 9876543210"}'
```
→ `warning_sign`: the number is registered and the name matches, but the phone differs from the
register entry; the share is listed (which does not make the offer real).

## What's in here

| Path | What |
|---|---|
| `app/verdict.py` | The rules. Start reading here. |
| `app/extract.py` | Regex extraction from pasted text (untrusted input). |
| `app/vision.py` | Optional screenshot reader (Claude), output re-validated. |
| `app/records.py`, `app/db.py` | SQLite schema, loaders, lookups (parameterised SQL). |
| `app/middleware.py`, `app/ratelimit.py`, `app/errors.py` | Body caps, headers, rate limits, error shape. |
| `scripts/` | Load real lists (`load_data.py`), fetch NSE list (`fetch_nse.py`). |
| `docs/` | PRD, architecture, API, DB, auth, plan, setup, testing, debugging, security, privacy, data sources, frontend next, mentor analysis. |
| `CLAUDE.md` / `AGENTS.md` | Rules for AI coding agents working on this repo. |

Docs deliberately **not** written: Design.md (no UI yet; see FRONTEND_NEXT.md), Features.md (v1 is one
feature), MCP.md (no MCP server is used by the app).

## Known gaps (honest list)

- **Sample data only.** Real lists could not be downloaded from the build machine (sebi.gov.in and
  nseindia.com were blocked there). Loaders exist; the NSE format is the commonly used `EQUITY_L.csv`
  layout and is **unverified against a fresh download**; the SEBI loader needs a CSV you prepare (see
  docs/DATA_SOURCES.md).
- **Screenshot reading is untested against the live Claude API** (no key was used). The code path is
  tested with a stub.
- Rate limiter is in-memory: correct for one process only.
- No accuracy numbers exist. Nothing here has been measured on real scam messages.
- Name matching is conservative and simple; spelling variants can produce warnings or misses.

Not legal or investment advice. Have a lawyer review the privacy note before public launch.
