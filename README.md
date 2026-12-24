# Asli: check the tip before you pay

Paste an investment tip. Asli compares the claims in it with copies of SEBI's register and NSE's list of shares, and
shows the evidence: what matches, what doesn't, and what it can't tell. Prototype for Inceptrix 3.0, Round 1.

- **Live demo:** <https://asli.ugesh-official13.workers.dev>
- **Repository:** <https://github.com/ugesh13/Asli_Inceptrix>
- **The rule behind everything:** fixed rules decide every result. A model, if switched on, only reads screenshots.

Early prototype, not refined. Not legal or investment advice. "Records match" is not a safety guarantee.

## What is real and what isn't

| Part | Status |
| --- | --- |
| NSE's list of shares | **Real**: NSE's own file, 2,658 shares, dated 18 December 2026. After 14 days it no longer counts (see "Keep the NSE list fresh") |
| SEBI's register | **A sample of 6 made-up rows.** SEBI shows it page by page and offers no single file. A sample row never gives "Records match", and the site says that it is a sample |
| Reading screenshots | Built and tested with made-up answers, never with the real API. Off by default, and not available on the public site |
| Accuracy | Not measured. There is no labelled set of real scam messages yet |

## What's here

| Folder | What |
| --- | --- |
| `Asli_frontend_v0.2/asli-frontend/` | The website: React, TypeScript, three.js, in English and Hindi. [README](Asli_frontend_v0.2/asli-frontend/README.md), [design](Asli_frontend_v0.2/asli-frontend/DESIGN.md) |
| `asli-backend/` | FastAPI and SQLite: the rules, the lists, the API. Also serves the built website. [README](asli-backend/README.md), [API](asli-backend/docs/API.md), [rules](asli-backend/docs/ARCHITECTURE.md) |
| `asli-cf-worker/` | The public site on Cloudflare: the same API and the same rules in JavaScript. Tests hold both to the same answers, word for word |
| `docs/AUDIT_2026-12-24.md` | What was checked and changed in the last big round, and what is still open |

## Run it on your computer

You need Python 3.12 or newer and Node 24 or newer. In PowerShell, from this folder:

```powershell
# 1. The backend, http://127.0.0.1:8000
cd asli-backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --no-server-header
```

```powershell
# 2. The website, in a second window
cd Asli_frontend_v0.2\asli-frontend
npm ci
npm run build    # then open http://127.0.0.1:8000
npm run dev      # or: http://localhost:5173, for working on it
```

A fresh copy starts with made-up samples of both lists. To load NSE's real one, in `asli-backend`:

```powershell
.\.venv\Scripts\python.exe -m scripts.fetch_nse     # prints the next command, with the right date in it
```

## A one-minute demo

On the public site, or on your own computer once NSE's list is loaded:

1. Under "No tip handy? Try one of these", press **The phone number is not the one on the register**. The result is a
   warning sign: the registration number is in the register, but with another phone number.
2. Go back up and press **The share is on NSE's list**. The share matches NSE's own list. The adviser stays "Can't
   confirm", because the register is only a sample.
3. Press **It has no number or name we can look up**. Asli says that it can't tell, and what to do instead.
4. Switch the language, download the result as a picture, or save the check and open it again under "Saved check".

## Test it

```powershell
cd asli-backend
.\.venv\Scripts\python.exe -m pytest -q      # 143 tests
cd ..\asli-cf-worker
node --test "test/*.test.mjs"                 # 60 tests
cd ..\Asli_frontend_v0.2\asli-frontend
npm test                                      # build, texts, 13 unit tests, 81 browser tests
```

The browser tests need Google Chrome and the backend's `.venv`. What they cover: [TESTING.md](asli-backend/docs/TESTING.md).

## Put it online

The public site is one Cloudflare Worker with the built website, the lists (`data.json`, not in git) and a D1 database
for saved checks.

```powershell
cd Asli_frontend_v0.2\asli-frontend
npm run build                                          # 1. the website
cd ..\..\asli-backend
.\.venv\Scripts\python.exe -m scripts.export_worker     # 2. the lists: the first time, and when they changed
cd ..\asli-cf-worker
npx wrangler@4.177.0 dev --local --port 8787           # 3. try it on http://127.0.0.1:8787, stop it with Ctrl+C
npx wrangler@4.177.0 deployments list                  # 4. note the version that is live now
npx wrangler@4.177.0 deploy                            # 5. put it online
```

If something is wrong afterwards, go back to the version you noted:

```powershell
npx wrangler@4.177.0 rollback <version-id>
```

A rollback changes the website, the rules and the lists together. Saved checks stay.

## Keep the NSE list fresh

14 days after its date, a list no longer counts: every share becomes "Can't confirm", on purpose. The list of 18 December
2026 counts until 1 January 2027. So at least every 14 days, in `asli-backend`:

```powershell
.\.venv\Scripts\python.exe -m scripts.fetch_nse
.\.venv\Scripts\python.exe -m scripts.load_data nse data/official/nse_EQUITY_L_<date>.csv --as-of <date>
.\.venv\Scripts\python.exe -m scripts.export_worker
```

Then deploy as above. The website itself doesn't have to be built again.

## Before a public launch

- A contact for complaints, which only the team can name (`GRIEVANCE_CONTACT` in the website's `src/config.ts`), terms of
  use, and a lawyer's review of the Privacy page.
- A complete copy of SEBI's register.
- A native speaker's review of the Hindi texts.
- A labelled set of real messages, to know how often Asli is right.
