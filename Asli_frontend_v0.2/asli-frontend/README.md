# Asli website

Paste an investment tip. Asli compares the registration number, the adviser's name and contact details, and the shares in
it with copies of SEBI's and NSE's lists, and shows the evidence for each claim. **Early prototype, not refined.** The SEBI
register is still a small made-up sample, and the site says so.

React 19, TypeScript, Vite, plain CSS and three.js. English and Hindi. Four pages: `/`, `/saved`, `/privacy` and "not
found". Each one is built to finished HTML, so it can be read before any script has run.

## Run it

You need Node 24 or newer, and the backend running on port 8000 (`asli-backend/README.md`).

```bash
npm ci
npm run dev          # http://localhost:5173, passes /v1 and /health on to the backend
```

The built site is what people get:

```bash
npm run build        # writes dist/
```

The backend serves `dist/` at <http://127.0.0.1:8000>, and the Cloudflare Worker uploads it (main README).
`npm run preview` shows it on port 5173.

## Test it

```bash
npm test             # build, texts, unit tests, browser tests
```

| Command | What it checks |
| --- | --- |
| `npm run check:i18n` | Every text, and every sentence the rules can say, exists in English and Hindi |
| `npm run test:unit` | 13 tests of small functions |
| `npm run test:e2e` | 81 browser tests of the built site: `check` (16), `saved` (6), `site` (17), `layout` (34), `a11y` (8) |

The browser tests need Google Chrome (`CHROME_PATH` if it isn't in the usual place) and the backend's `.venv`. They start
their own backend on port 8010 with a throwaway database, so yours is left alone. To run them against a site that is
already up, for example the Worker: `BASE_URL=http://127.0.0.1:8787 npm run test:e2e`.

Every test also fails on any browser error or warning, and on any request to another site.

## Where things are

| Path | What |
| --- | --- |
| `src/boot.ts` | The small first script. Starts the app after the page is visible, and remembers what was pressed before that |
| `src/App.tsx`, `src/nav.ts` | Pages, titles, moving between pages, Back |
| `src/views/` | One file per page or part. `useCheck.ts` holds a check from start to finish |
| `src/ui/` | Header, footer, buttons, notices, icons, the picture for sharing a result |
| `src/api/` | Calls to the API, its types, and the Hindi for its sentences |
| `src/scene/` | The 3D note: `Scene.ts` draws it, `config.ts` has every number, `tier.ts` decides what a device gets, `Poster.tsx` is the still picture |
| `src/i18n.ts` | All texts in both languages |
| `src/styles/` | `tokens.css` first (colours, type, spacing), then one file per area |
| `src/config.ts` | Settings for one deployment, see below |
| `scripts/prerender.mjs` | Turns each page into HTML, with the styles inside |
| `DESIGN.md`, `PRODUCT.md` | Why it looks and speaks the way it does. Read them before changing either |

## Settings

| Setting | Where | For |
| --- | --- | --- |
| `GRIEVANCE_CONTACT` | `src/config.ts` | **Needed before a public launch.** While empty, the Privacy page has no contact section |
| `HOST` | `src/config.ts` | Who runs the servers, and for how long they keep technical records (shown on the Privacy page) |
| `LINKS` | `src/config.ts` | The official pages people are sent to |
| `VITE_SITE_URL` | when building | The site's address, for share previews and search engines |
| `VITE_API_BASE` | when building | Only if the API has another address. Then add that address to `connect-src` in the three security policies (`public/_headers`, `asli-cf-worker/handler.js`, `asli-backend/app/middleware.py`), and the site's to `ASLI_CORS_ALLOW_ORIGINS` |

After changing the look of the home page, `node scripts/make-images.mjs` draws the picture for link previews and the
phone icon again, from the page on port 5173.

## Measured on 24 December 2026

This version next to the one that was public on that day. The Worker served both on the same computer, so the way to
Cloudflare isn't in these numbers: from here, the public site takes about 0.3 s longer to give its first answer.

| | Public that day | This version |
| --- | --- | --- |
| Lighthouse 13.9.1, speed on a phone, three runs | 73, 75, 75 | 100, 100, 100 |
| Lighthouse, speed on a computer, one run | 89 | 100 |
| Lighthouse, accessibility / best practices / SEO | 100 / 100 / 100 | 100 / 100 / 100 |
| Weak phone: first text visible | 736 ms | 736 ms |
| Weak phone: page loaded | 1,301 ms | 856 ms |
| Weak phone: longest freeze | 157 ms | 106 ms |
| Worst jump while loading (0.1 is poor) | 0.20 | 0 |
| Home page, compressed | 38.7 KB | 29.4 KB |
| Scripts without the 3D, compressed | 100 KB | 117 KB |

"Weak phone" is Chrome with 1.6 Mbps, 150 ms delay and a processor slowed down four times, the middle of five visits.
About two thirds of what the scripts grew by is text: every sentence of a result now exists in Hindi too. They start after
the page is visible.

Measure only while the computer has nothing else to do. With other programs busy, the same build scored 71 to 97.

**Not measured:** how smoothly the 3D runs on real phones. Look at it on a mid-range Android with Chrome's remote debugging.
If it is slow there, it switches itself to the still picture; `?tier=c` forces that.
