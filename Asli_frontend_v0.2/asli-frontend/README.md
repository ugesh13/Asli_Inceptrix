# Asli frontend v0.2 (3D glass)

Paste an investment tip or upload a screenshot; Asli checks each claim against copies of the SEBI register and
NSE's list of shares and shows the evidence. **Early prototype, not refined. Runs on made-up SAMPLE data until
the real lists are loaded into the backend.**

## Run it (with the backend)
```bash
# 1. backend (from asli-backend/)
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. frontend (from asli-frontend/), Node 20+
npm ci
npm run dev            # http://localhost:5173  (proxies /v1 and /health to :8000)
# or: npm run build && npm run preview   (also on :5173 with proxy)
```
By default the frontend calls `/v1/...` same-origin (proxied in dev/preview to `http://127.0.0.1:8000`, or served directly by the backend). Set `VITE_API_BASE` if the backend is hosted on a different origin (backend CORS defaults to `http://localhost:5173,http://127.0.0.1:5173`).

Backend change shipped with this version: `app/main.py` now exposes `Retry-After` and `X-Request-ID` to the
browser (CORS `expose_headers`), so the 429 countdown can read the server's wait time. Test added; backend suite 56 passed.

## Test it
```bash
npx playwright install chromium   # or set CHROME_PATH to an installed Chrome
npm run build && npm run preview & # frontend on :5173, backend on :8000 (fresh start: tests use the rate limit)
npm run test:e2e
```
23 tests: hero/panel overlap at 1440x900, 1280x720, 1024x768, 390x844, 360x740, 320x640 and 200% zoom; touch
targets at least 48px; warning / match / can't-confirm checks against the live backend; inline validation; save,
look up, optimistic delete, then not found; failed delete rolls back; 500 with reference; network failure;
offline; 503 screenshot reading off; wrong file type; clipboard permission denied; phone; reduced motion loads no
three.js; full motion renders the scene with Lenis; real 429 with countdown. Screenshots land in `screenshots/`.

## What's where
- `src/scene/` plain three.js scene "the lens over the records" (no downloaded assets), tiers A/B/C, runtime guard,
  pause when the tab is hidden, full dispose on unmount. Every number in `src/scene/config.ts`.
- `src/views/` Home (hero, dock, result, how-it-works), Saved, Privacy, NotFound. `src/api/` typed client.
- `DESIGN.md` is the source of truth (60-30-10, the "modern" brief, touch, states, motion principles, removed AI tells).

## Measured, not guessed
- Build: main JS 284.6 kB (88.8 kB gzip), lazy 3D chunk 551.2 kB (137.5 kB gzip), CSS 18.9 kB, fonts 67.7 kB.
  The text box works before the 3D chunk loads.
- Frame rate on real phones and laptops: **not measured yet** (only headless Chrome with software rendering here).
  Measure on a mid-range Android with Chrome remote debugging; if it stutters, the runtime guard drops to the poster,
  or force it with `?tier=c`.

## Known differences from the v2 prompt
- Reduced motion shows the CSS poster (no WebGL at all) instead of one still 3D frame: cheaper, same intent.
- Evidence cards carry the outcome with an icon and a coloured word, not a coloured left border (that is an AI tell).
- Real upload progress is shown for screenshots only; text checks show honest "still working" text after 4 s.
