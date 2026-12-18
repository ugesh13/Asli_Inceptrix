# Debugging

Every response has `X-Request-Id`; every log line is JSON with `request_id`. Find the failing request
with `grep <id>` in the logs. Logs never contain bodies or raw IPs, so reproduce with your own input.

| Symptom | Likely cause | Fix |
|---|---|---|
| Every result "Can't confirm" | No active dataset, data older than `ASLI_MAX_DATA_AGE_DAYS`, or sample data with `ASLI_ENV=production` | Check `/health` → `datasets`; reload lists |
| A real adviser flagged `REG_NO_BELONGS_TO_OTHER` | Name spelled differently from the register | Check `names_match` in `app/normalize.py`; add a test with the pair |
| `CONTACT_MISMATCH` on a genuine tip | Adviser uses a number not in the register | Expected behaviour (warning, not proof); consider softening per field |
| Share not extracted | Symbol written without `NSE:`, `#`, `$` or "symbol:" | Extend patterns in `app/extract.py` with a test |
| 503 on `/v1/check/image` | Vision off, no API key, API error/timeout | Set env; logs show `vision_api_error` with status only |
| 413 | Body over 32 KB (JSON) or 5 MB (image) | Expected |
| 429 in tests | Limiter state leaking | `limiter.reset()` (autouse fixture does this) |
| "database is locked" | Long write while loading a big list | Loads run in one transaction; retry; don't run two loads at once |
| Admin 404 | `ASLI_ADMIN_API_KEY_SHA256` not set | Set the hash, restart |

Method: reproduce, write a failing test, fix, re-run only the failing test, then the suite.
