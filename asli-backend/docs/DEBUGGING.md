# Debugging

Every response has an `X-Request-Id`, and every log line is JSON with that `request_id`. Find a failed request with
`grep <id>` in the log. Logs never contain messages or plain IP addresses, so use your own text to reproduce it.

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Every result is "Can't confirm" | No list loaded, a list older than `ASLI_MAX_DATA_AGE_DAYS`, or sample data | Look at `/v1/sources`: `kind` says `sample`, `stale` or `official`. Load a fresh list (DATA_SOURCES.md) |
| A real adviser gets `REG_NO_BELONGS_TO_OTHER` | The name is spelled differently from the register | Look at `names_match` in `app/normalize.py`, add a case with the pair |
| `CONTACT_MISMATCH` on a genuine tip | The adviser uses only a number that isn't in the register | Expected: a warning, not proof |
| `CONTACT_PARTLY_MATCHES` | One phone number is registered, a second one isn't | Expected: "Can't confirm", with the extra number named |
| A share isn't found in the text | The symbol is written without `NSE:`, `#`, `$` or "symbol:" | Extend the patterns in `app/extract.py` **and** `rules.js`, with a case in `tests/engine/cases.json` |
| The website and this backend give different answers | The rules were changed in one place only, or the lists have different dates | Run both engine tests (ARCHITECTURE.md), compare `/v1/sources` on both |
| 422 `image_unreadable` | The model read the picture, but nothing usable came back | Try a sharper screenshot, or paste the text |
| 503 on `/v1/check/image` | `..._unavailable`: switched off, no key, or on Cloudflare. `..._busy`: too many requests to the model. `..._failed`: an error at the model | Paste the text instead. The log has `vision_api_error` with the status only |
| `save_failed: true` | The database could not be written | The result is still right. The log has `store_failed` with the kind of error |
| 413 | Over 32 KB of JSON, 4,000 characters, or 5 MB for an image | Expected |
| 429 in tests | The limiter remembers earlier requests | `limiter.reset()` (a fixture does this for every test) |
| "database is locked" | A big list is being loaded | Try again; don't load two lists at once |
| Admin routes give 404 | `ASLI_ADMIN_API_KEY_SHA256` isn't set | Set the hash and restart. On Cloudflare there are none |
| The website shows an old version | It was not rebuilt, or the Worker runs with the old build | `npm run build`, then restart `wrangler dev` |

Method: reproduce it, write a test that fails, fix it, run that test, then the whole suite.
