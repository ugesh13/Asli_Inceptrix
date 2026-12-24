# Implementation plan

| When | Step | Status on 24 Dec 2026 |
| --- | --- | --- |
| 18 Dec | Schema, loaders, lookups, rules, API, security, tests | Done |
| 18–20 Dec | Real lists | NSE: done (2,658 shares, dated 18 Dec 2026). SEBI: still a sample, there is no single file to download |
| 21–22 Dec | Screenshots: set a key, try 20 real screenshots, measure the time | Code and 13 tests done. Never run against the real API: needs a key |
| 23 Dec | Website v1 | Done, in English and Hindi, live on Cloudflare |
| 24 Dec | Labelled set of real messages (SEBI warnings, news cases), two reviewers, list every miss | To do |
| 24 Dec | Record the demo, submit by 23:59 IST | The team |
| By 1 Jan 2027 | Refresh the NSE list, then at least every 14 days (DATA_SOURCES.md) | To do |
| Finals (19–20 Feb 2027) | Look up UPI IDs and links, refresh the lists every night, Redis limiter if this backend goes public, WhatsApp bot trial | Planned |

Rule for the order: one feature at a time, with tests and `pip-audit` clean before the next. (One Pillow advisory has no
fix yet: SECURITY.md.)
