# Testing

`pytest -q` runs 55 tests in under a second. No network, no API key needed.

| File | Covers |
|---|---|
| `tests/test_extract.py` | Reg nos (spaces, case, hyphens), share forms, phones/e-mails/UPI/domains, names, zero-width and full-width obfuscation, item caps |
| `tests/test_verdict.py` | Every rule against a real in-memory SQLite: match, copied number, cancelled, sample-not-found, real-not-found, stale data, sample refused in production, contact mismatch/match, name-only, BSE, nothing to check, loader rollback, bad dates |
| `tests/test_api.py` | Main flow; oversized text/body/chunked body; unknown fields; bad JSON; SQL injection; prompt-injection text; XSS payload stays JSON; 429 + Retry-After; admin limited before key check; security headers; CORS allowlist; 404/405/500 shapes (500 hides internals); image: off, fake image, oversized, decompression bomb, stubbed vision with forged verdict text; consent store/access/delete with wrong tokens; bad ids; retention purge; admin 401/403/404/path injection; production CORS guard |

Not tested: the live Claude call (stubbed), real SEBI/NSE files, load/latency, multi-process rate limiting.

Next: a labelled set of real scam messages (SEBI investor-awareness material, news cases), each reviewed
by two people; report every wrong "Records match" as a bug. Do not publish an accuracy number from a small set.
