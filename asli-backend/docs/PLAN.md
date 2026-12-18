# Implementation plan

| When | Step | Status |
|---|---|---|
| 18 Dec | Schema, loaders, SEBI/NSE lookups, verdict rules, API, security, tests | Done (this zip, sample data) |
| 18–20 Dec | Get real lists: run `scripts/fetch_nse.py`; build the SEBI CSV (DATA_SOURCES.md); load with `--as-of` | To do |
| 21–22 Dec | Screenshot path: set `ANTHROPIC_API_KEY`, `ASLI_VISION_ENABLED=true`; test on 20 real screenshots; measure latency | To do |
| 23 Dec | Frontend v1 (see FRONTEND_NEXT.md) calling `/v1/check` | To do |
| 24 Dec | Labelled sample set (SEBI warnings, news cases), two reviewers, list every miss; record demo; submit by 23:59 IST | To do |
| Finals (19–20 Feb 2027) | Payee (@valid UPI) and domain checks, nightly sync job, Redis limiter, WhatsApp bot spike | Planned |

Order rule: one feature at a time, tests and `pip-audit` green before the next.
