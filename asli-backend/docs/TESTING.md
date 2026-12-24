# Testing

| What | How | Tests |
| --- | --- | --- |
| This backend | `pytest -q` | 175 |
| The Cloudflare Worker | `node --test "test/*.test.mjs"` in `asli-cf-worker/` | 86 |
| The website, small parts | `npm run test:unit` in `Asli_frontend_v0.2/asli-frontend/` | 16 |
| The website in a browser | `npm run test:e2e` there | 86 |

No test needs the internet or an API key. `npm test` builds the website and runs all of its checks.

## This backend

| File | Covers |
| --- | --- |
| `tests/test_extract.py` (29) | Registration numbers (spaces, case, hyphens), ways to write a share, phones, emails, UPI IDs and links, names, hidden and full-width characters, Hindi digits, limits on the number of items, slow patterns |
| `tests/test_verdict.py` (17) | Every rule against a real SQLite database: match, copied number, cancelled, sample, missing, old data, sample refused in production, contact details, name only, BSE, nothing to check, loading that goes wrong |
| `tests/test_engine_cases.py` (65) | The 61 shared messages in `tests/engine/`: the expected result, and the exact answer word for word. The Worker runs the same ones |
| `tests/test_api.py` (43) | The main flow; oversized text, body and chunked body; unknown fields; bad JSON; SQL injection; prompt injection; XSS stays JSON; 429; admin limits, keys and paths; headers; CORS; error shapes; image problems; saving, opening, deleting, wrong codes, expiry; a result that can't be saved is still shown |
| `tests/test_vision.py` (13) | The screenshot reader with made-up model answers: good, cut off, refused, busy, no key, forged results |
| `tests/test_web.py` (8) | Serving the website: pages, the 404 page, only real files are cached, the same security policy as on Cloudflare, deploy settings stay private |

## The Worker

`test/rules.test.mjs` (68) runs the shared messages, and checks that a match only ever comes from real, fresh data, that
the same details are found as in `tests/test_extract.py`, and that slow patterns stay fast. `test/handler.test.mjs` (18)
covers the API: shapes, errors, limits, saving, headers, caching, and what the log must not contain.

## The website

The browser tests start this backend themselves on port 8010 with a throwaway database, and check real answers from it.
With `BASE_URL=http://127.0.0.1:8787` the same tests run against the Worker. They cover every page in English and Hindi
at sizes from 320 to 2560 px, accessibility (axe), the keyboard, all links, all error states, less motion, printing,
and a slow connection.

## Not tested

- The live Claude API: only made-up answers were used.
- A real SEBI register, because there is no complete copy.
- Many people at once, and more than one process.
- Real phones: only Chrome with phone sizes and a slowed-down processor and connection.

Next: a labelled set of real scam messages (SEBI's investor-awareness material, news cases), each judged by two people.
Report every wrong "Records match" as a bug. Don't publish an accuracy number from a small set.
