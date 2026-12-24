# Asli backend: early prototype

> **EARLY PROTOTYPE, NOT REFINED, NOT THE FINAL PRODUCT.** Built for Inceptrix 3.0 Round 1 and to be
> upgraded during the 24-hour finals (19–20 Feb 2027).
> **The bundled lists are made-up SAMPLES**, not SEBI or NSE records. NSE's own list can be loaded with two
> commands (docs/DATA_SOURCES.md). SEBI publishes no single file, so the register is still a sample.

Asli checks the claims in an investment tip against copies of official lists and returns one of three
results, claim by claim, with the evidence:

| Result | Meaning |
| --- | --- |
| **Records match** | Every claim we could check agrees with a recent copy of the official list. *Not a safety guarantee.* |
| **Warning sign** | At least one claim contradicts the records. *A warning, not proof of fraud.* |
| **Can't confirm** | The data is missing, old or only a sample, or there was nothing to check. |

One input: pasted text, or a screenshot if that is switched on. Two lists: SEBI's register of intermediaries
and NSE's listed shares. Fixed rules decide. A model, if switched on, only reads screenshots.

**The same rules exist twice:** here in Python, and in `asli-cf-worker/rules.js` for the public site on
Cloudflare. `tests/engine/` holds the cases both must pass and the exact answers both must give, so change
them together.

## Run it (2 minutes)

```bash
python3 -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --no-server-header         # API docs: http://127.0.0.1:8000/docs
pytest -q                                                 # 143 tests
```

If the website has been built (`npm run build` in `Asli_frontend_v0.2/asli-frontend`), this server also shows
it at <http://127.0.0.1:8000>.

```bash
curl -s -X POST http://127.0.0.1:8000/v1/check -H 'Content-Type: application/json' \
  -d '{"text":"Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER. Call 9876543210"}'
```

With the sample lists the answer is `warning_sign`: the phone number is not the one in the register. The
registration number and the share are both in the lists, but stay "can't confirm", because a made-up sample
row never counts as a match.

## What's in here

| Path | What |
| --- | --- |
| `app/verdict.py` | The rules. Start reading here. |
| `app/extract.py`, `app/normalize.py` | Finds numbers, names, shares, phones, links and UPI IDs in pasted text (untrusted input). |
| `app/vision.py`, `app/images.py` | Optional screenshot reader (Claude). What it returns is checked again by the same patterns. |
| `app/records.py`, `app/db.py` | SQLite schema, loaders, lookups (parameterised SQL). |
| `app/routes/`, `app/schemas.py`, `app/errors.py` | The API: addresses, shapes, one error format. |
| `app/middleware.py`, `app/ratelimit.py`, `app/logging_conf.py` | Size limits, headers, rate limits, logs without personal data. |
| `app/storage.py` | Saved checks: only with consent, for 30 days, opened and deleted with a code. |
| `app/web.py` | Serves the built website. |
| `scripts/` | `fetch_nse.py` downloads NSE's list, `load_data.py` loads a list, `export_worker.py` writes the lists for the Cloudflare site. |
| `docs/` | API, architecture, data sources, setup, testing, security, privacy, database, debugging, auth, integrations, PRD, plan, website, mentor analysis. |
| `CLAUDE.md` / `AGENTS.md` | Rules for AI coding agents working on this folder. |

## Known gaps (honest list)

- **The SEBI register is a sample of 6 made-up rows.** Until a complete copy is loaded, no registration number
  can lead to "Records match", and an unknown one is not a warning.
- **The NSE list ages.** 14 days after its date, shares become "Can't confirm" until it is refreshed. It is
  NSE's main list: SME shares, funds (ETFs) and BSE shares are not in it.
- **Screenshot reading has never run against the live Claude API** (no key was used). 13 tests cover it with
  made-up answers. The Cloudflare site can't read screenshots at all.
- Names are compared simply and carefully. Other spellings can be missed, and a name written in Hindi letters
  is not found.
- The rate limiter lives in memory: correct for one process only.
- No accuracy numbers exist. Nothing here has been measured on real scam messages.
- `pip-audit` reports one advisory for Pillow that has no fixed version yet. It needs a TIFF file, and those
  never reach Pillow here (docs/SECURITY.md).

Not legal or investment advice. Have a lawyer review the privacy note before public launch.
