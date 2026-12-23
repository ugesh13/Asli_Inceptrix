# Asli — check the tip before you pay

Inceptrix 3.0 Round 1 prototype for Indian retail investors. Paste an investment tip (or upload a screenshot when Vision is enabled); Asli extracts claims and checks them against copies of SEBI's intermediary register and NSE's listed equities, returning per-claim evidence, `as_of` dates, and explicit limits.

- **Live demo (Cloudflare Workers):** https://asli.ugesh-official13.workers.dev
- **Repository:** https://github.com/ugesh13/Asli_Inceptrix
- **Core rule:** Fixed rules decide every verdict. A model (if enabled) only reads screenshots and never sets a verdict.

## Architecture
- `asli-backend/`: FastAPI + SQLite (`app/extract.py`, `app/verdict.py`, `app/records.py`, `app/storage.py`, `app/middleware.py`). Also serves the built frontend from `Asli_frontend_v0.2/asli-frontend/dist/`.
- `Asli_frontend_v0.2/asli-frontend/`: React 19 + Vite 8 + TypeScript + plain CSS + Three.js (v4 3D glass-note design: `src/scene/Scene.ts`, `src/views/`, `src/styles/v4.css`; pages are prerendered at build; HTML poster when 3D is off).
- `asli-cf-worker/`: Cloudflare Worker + Static Assets deployment mirroring the fixed-rule engine (`data.json` is excluded from git; regenerate locally from official CSVs before running `npx wrangler deploy`). Saved checks use a D1 database that Wrangler creates on the first deploy.

## Data Status & Limitations
- **NSE equities (`EQUITY_L.csv`):** Official snapshot loaded (**2,658** rows, `as_of: 2026-12-18`, `is_sample_data: false`).
- **SEBI register:** **Simulated sample data** (6 rows, `is_sample_data: true`). SEBI publishes paginated web pages with no single CSV download; sample rows **never** produce `Records match`.
- **Screenshot reading (Claude Vision):** Switched off by default (`ASLI_VISION_ENABLED=false`, requires `ANTHROPIC_API_KEY` in `asli-backend/.env`).
- **Not legal or investment advice.** `Records match` is not a safety guarantee.

## Quick Setup (Local)
```powershell
# 1. Backend
cd asli-backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --no-server-header

# 2. Frontend (optional dev/preview server with /v1 proxy on :5173)
cd ..\Asli_frontend_v0.2\asli-frontend
npm ci
npm run build
npm run dev
```

## 60-Second Demo Steps
1. Open the app and click **Run example: A tip with a warning sign** → shows a warning with cross-claim contradiction flow (phone differs from register) and `"Example"` tag.
2. Click **Run example: A tip with a real NSE share** → shows NSE official match while SEBI sample data honestly stays `Can't confirm`.
3. Click **Run example: A tip we can't confirm** → shows plain guidance for uncheckable promises.
4. Switch **EN / हिंदी** in the header, download the **Proof Card (PNG)**, or open **How it works** for the scannable 3-step overview.

## Tests & Checks
```powershell
# Backend (59 tests)
cd asli-backend; .\.venv\Scripts\python.exe -m pytest -q

# Frontend i18n check, typecheck, build & Playwright (25 tests)
cd Asli_frontend_v0.2\asli-frontend
node scripts/check-i18n.mjs
npm run typecheck
npm run build
npx playwright test --trace off
```
See `Asli_frontend_v0.2/asli-frontend/tests/` for the Playwright matrix (`layout.spec.ts`, `flows.spec.ts`, `contrast.spec.ts`).
