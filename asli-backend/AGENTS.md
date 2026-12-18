# Project: Asli (backend)

## What this does
Checks the claims in a forwarded investment tip (pasted text or screenshot) against official lists
(SEBI intermediary register, NSE listed equities) and returns Records match / Warning sign / Can't
confirm, claim by claim, with evidence. Users: first-time investors in India. Early prototype.

## Non-negotiable product rules
- Rules decide verdicts (`app/verdict.py`). An LLM may only EXTRACT fields; never let model output set
  or influence an outcome. Re-validate every model field with `app/extract.py` patterns.
- Missing, stale or sample data must never produce "Records match". "Not found" is a warning only
  against a complete, fresh, real list.
- Every result says what it does NOT prove (`limits`). No percentage "safety score". Ever.
- Never present sample data as real. Never invent accuracy numbers.

## Stack (do not change without asking)
Python 3.12+, FastAPI, Uvicorn, SQLite (stdlib sqlite3, parameterised SQL only), Pydantic v2,
Pillow, optional Anthropic SDK (`claude-opus-5-5`, env `ASLI_EXTRACTOR_MODEL`).

## Engineering rules
- Secrets only in env vars, documented in `.env.example`. Never commit `.env`.
- Every endpoint: Pydantic model with `extra="forbid"`, size limits, a rate limit, tests incl. abuse cases.
- Errors go through `app/errors.py` (one JSON shape, no stack traces, no echo of input).
- Logs: no request bodies, no raw IPs, no phone/e-mail/UPI. Use `extra=` fields.
- Store nothing about a check unless `store_with_consent` is true; then minimise (`app/storage.py`).
- Schema changes: edit `SCHEMA` in `app/db.py` additively (CREATE ... IF NOT EXISTS); write a migration
  note in docs/DATABASE.md for anything destructive.
- Ask before adding a dependency. Run `pip-audit` after any dependency change.

## Commands
- Dev: `uvicorn app.main:app --reload --no-server-header`
- Test: `pytest -q`
- Audit: `pip-audit -r requirements.txt && bandit -q -r app scripts`
- Load data: `python -m scripts.load_data nse <file> --as-of YYYY-MM-DD`

## Before saying a task is done
Run the tests and audit and show the output; list files changed; list anything stubbed, mocked or
skipped; list assumptions to confirm. Never call work complete with a failing or skipped test.

## Decisions
See docs/ARCHITECTURE.md (decision log at the end).
