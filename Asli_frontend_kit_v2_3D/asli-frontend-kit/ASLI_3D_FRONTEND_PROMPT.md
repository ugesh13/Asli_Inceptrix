# Asli: 3D glass frontend build prompt (v2)

Paste everything below the line into Claude Code, opened in an empty folder `asli-frontend/` that sits next to
`asli-backend/`. Put `PRODUCT.md`, `DESIGN.md`, `SKILLS_SETUP.md` in that folder first, and `src/api/types.ts`
and `src/scene/config.ts` at those paths. This prompt replaces `ASLI_FRONTEND_PROMPT.md` (v1). Where the two
differ, this one wins.

---

## 0. Goal

Build **Asli**, a web page where anyone can paste an investment tip, or upload a screenshot of one, and see,
claim by claim, what matches the copies of SEBI and NSE records, what contradicts them, and what could not be
checked. The page sits on a **real-time 3D scene, a "verification lens over a wall of records"**, with glass
panels and smooth scroll. The 3D is the setting. **The tool is the product.**

Three things decide whether this is done, in this order:
1. **A first-time user can finish a check in under a minute without help**, on a mid-range Android phone and on
   a laptop. The text box is visible and usable on the first screen, before any 3D has loaded.
2. **Nothing overlaps, ever.** The headline and the input panel never touch at any size from 320px to 2560px or
   at 200% zoom (the v1 output failed exactly this). Section 5 gives exact positions; section 11 has the test.
3. **The 3D runs smoothly or steps aside.** It targets 60fps on a desktop with a discrete or recent integrated GPU.
   It drops to a lighter scene, then to a still poster, by itself. It stops when the tab is hidden and under
   reduced motion.

Read `PRODUCT.md` and `DESIGN.md` before anything else. They win over this prompt and over every skill.

**Hard rules (never break these):**
- No fake numbers anywhere: no accuracy %, user counts, "trusted by", reviews, testimonials, countdowns or
  "AI-powered" badges. The only numbers on screen come from the API (dates, record counts, character counts).
- Verdict words are exactly the API's labels: "Records match", "Warning sign", "Can't confirm". Under every
  "Records match" show: "Records match is not a safety guarantee."
- Show `data_notice`, `limits`, `disclaimer` and `not_checked` from the API verbatim. Never trim them.
- While the backend serves SAMPLE data, a visible amber "Sample data: these are made-up records" pill is in the
  header on every view.
- Footer on every view: "Early prototype, not refined. Not legal or investment advice."
- `claimed` and every `record` value come from a scammer's message. Render them as text only: never with
  `dangerouslySetInnerHTML`, never as a link, never as a `src`.
- No external network calls from the browser except the Asli API. Fonts are self-hosted. No analytics, no
  cookies, no CDN scripts, no remote textures or models. **The 3D scene uses no downloaded assets at all.**
- The access token from a saved check is shown once, kept in memory only, never in localStorage, the URL or logs.

## 1. Stack and setup

Versions checked on npm on 18 Dec 2026. Pin them exactly.

```bash
npm create vite@latest . -- --template react-ts
npm i react@19.3.1 react-dom@19.3.1 three@0.187.0 lenis@1.3.31 @fontsource-variable/schibsted-grotesk@5.3.1
npm i -D @types/three@0.187.0 typescript@7.1.2 vite@8.4.4 @vitejs/plugin-react@6.3.1 @playwright/test
```

- No CSS framework, no component library, no animation library, no react-three-fiber. Plain CSS custom
  properties in `src/styles/tokens.css` straight from DESIGN.md; plain three.js in one module.
- Routing: `react-router` is allowed but not needed. Three views: `/` (home), `/saved`, `/privacy`, plus a 404.
  A 30-line hash-free router using `history.pushState` is fine.
- Env: `VITE_API_BASE` (default `http://127.0.0.1:8000`). The backend's CORS allows `http://localhost:5173`.

Folder layout:
```
src/
  api/types.ts          (given; mirrors the backend exactly)
  api/client.ts         fetch wrapper: timeout 20s, AbortController, parses ApiErrorBody, reads Retry-After
  scene/config.ts       (given; every motion and tier number lives here, nowhere else)
  scene/tier.ts         picks tier A, B or C (section 8)
  scene/Scene.ts        plain class: init(canvas, tier), setState(s), setScroll(p), setPointer(x,y), dispose()
  scene/wall.ts         InstancedMesh record wall + procedural tile texture
  scene/lens.ts         lens ring + glass disc
  scene/scan.ts         scan-line shader
  scene/SceneHost.tsx   React wrapper: lazy-imports Scene.ts after first paint, owns the canvas
  scene/Poster.tsx      tier C still image, pure CSS + inline SVG
  motion/lenis.ts       one Lenis instance, created only when motion is allowed
  ui/                   Button, TextArea, FileDrop, ModeSwitch, ConsentCheck, GlassPanel, VerdictSheet,
                        EvidenceCard, NotChecked, Notice, TokenReveal, Icon
  views/Home.tsx  views/Saved.tsx  views/Privacy.tsx  views/NotFound.tsx
  styles/tokens.css  styles/base.css
```

**StrictMode and WebGL cleanup (React 19 mounts effects twice in development):**
- Create the renderer inside `useEffect`, never at module scope or in render.
- The cleanup must: call `renderer.setAnimationLoop(null)`; remove every listener it added (`pointermove`,
  `resize`, `visibilitychange`); call `.dispose()` on every geometry, material and texture; call
  `renderer.dispose()` then `renderer.forceContextLoss()`; and set the Scene reference to `null`.
- Guard against the double mount with a local `let disposed = false` checked after the dynamic `import()`
  resolves, so a scene that finishes loading after unmount disposes itself at once.
- After 20 route changes in development, `renderer.info.memory.geometries` and `.textures` must be the same as
  after the first. Log them once per route change in dev only.

## 2. Design tokens

All values come from DESIGN.md, which is the source of truth. This is the subset the scene and layout need.

**Design-pixel unit.** The layout is specified at 1440×900. On screens 1024px and wider, use
`--u: calc(100vw / 1440)` for horizontal positions and gaps, capped with `min()` at 1.25 so 2560px screens do not
blow up: `--u: min(calc(100vw / 1440), 1.25px)`. Font sizes use `clamp()` (below), never `--u` alone, so zoom works.
Below 1024px, use plain px and the phone layout.

| Token | Value | Used for |
|---|---|---|
| `--bg` | #0A1424 | Page, scene clear colour and fog colour (they must be identical so the scene melts into the page) |
| `--surface` | #0E2238 | Solid fallback for glass |
| `--raised` | #13304F | Wall tiles' base colour, hover |
| `--rule` | #2A5680 | Hairlines only |
| `--control-edge` | #4A7BAA | Input and button borders, lens ring |
| `--text` | #E6EEF7 | Body and headings |
| `--text-muted` | #93A9C0 | Secondary text |
| `--accent` / `--match` | #5CE1F5 | Primary button, focus ring, "Records match", scan line |
| `--warning` | #FF5C6C | "Warning sign" |
| `--unknown` / `--sample` | #F5B63A | "Can't confirm", sample-data pill |
| `--glass-fill` | rgba(14,34,56,0.62) | Glass panel fill |
| `--glass-edge` | rgba(147,169,192,0.22) | Glass panel 1px border |
| `--glass-hi` | inset 0 1px 0 rgba(230,238,247,0.10) | Top-edge highlight (light comes from the upper left) |
| `--glass-shadow` | 0 24px 48px -24px rgba(0,0,0,0.6) | The only shadow |
| `--glass-blur` | blur(20px) saturate(140%) | `backdrop-filter` |

**Type** (Schibsted Grotesk variable, self-hosted):
| Role | Size | Weight | Line-height | Tracking |
|---|---|---|---|---|
| Display (hero headline) | `clamp(2.5rem, 5.2vw, 4.75rem)` (76px at 1440) | 800 | 0.98 | -0.03em |
| Verdict word | `clamp(2.25rem, 4.4vw, 4rem)` | 800 | 1.0 | -0.02em |
| H2 | `clamp(1.75rem, 2.6vw, 2.5rem)` | 700 | 1.1 | -0.01em |
| Lead | 1.25rem | 400 | 1.45 | 0 |
| Body | 1rem (16px minimum in inputs) | 400 | 1.5 | 0 |
| Label, button | 1rem | 600 | 1.2 | 0 |
| Small | 0.875rem | 400 | 1.45 | 0 |

Tabular numbers on dates, registration numbers and counts. Sentence case. No all-caps eyebrows.

**Spacing scale (px):** 4, 8, 12, 16, 24, 32, 48, 72, 112. **Radius:** 8 controls, 16 glass panels, 12 evidence cards.

**Glass rule.** Glass is for exactly three things: the input panel, the verdict sheet with its evidence cards,
and the saved-check panel. The header gets a thin glass bar only after the page scrolls 24px. Nothing else.
Text on glass must keep 4.5:1 against the **brightest thing the scene can put behind it**. So:
(a) lifted coloured tiles are kept out of the zone behind text panels (section 6, M6); (b) fill opacity never
drops below 0.62; (c) when `backdrop-filter` is unsupported, or under `prefers-reduced-transparency: reduce` or
`forced-colors: active`, the panel is solid `--surface`.

## 3. Assets

None to download. Everything in the scene is made in code:
- **Tile face texture:** one 256×160 `CanvasTexture` drawn at start-up: `--raised` fill, three `--rule`
  bars (widths 70%, 52%, 38% of the tile, 10px tall, 24px apart, left-aligned at 20px) and a 2px left stripe in
  `--control-edge`. It suggests "a line of record" without real text. Shared by every tile; dispose on cleanup.
- **Icons:** three in-house inline SVGs from DESIGN.md (tick in a circle, bar in a triangle, question mark in a circle).
- **Poster (tier C):** pure CSS: `--bg` page, a 7×5 grid of 1px `--rule` rectangles in perspective
  (`transform: perspective(900px) rotateX(18deg)`), one 2px `--control-edge` ring where the lens sits, fading
  out with a `mask-image` radial gradient. No image file.
- **Font:** `@fontsource-variable/schibsted-grotesk`. Keep its OFL licence file in the build.
- **Favicon:** inline SVG of the lens ring, `--accent` stroke on `--bg`.

## 4. The 3D concept: "the lens over the records"

Why this and not a generic 3D blob: Asli's whole job is to hold a claim up against a register. So the scene is a
dark **wall of record tiles** (the register) receding into fog, and a **glass lens** (Asli) that moves over it.
When you check a tip, the lens sweeps the wall, and one tile lifts out for each claim, tinted by its outcome.
The motion explains the product without words, and it never carries information the page doesn't also say in
text.

**World:** units are metres; camera at `(0, 0, 8)` looking at `(0, 0, -8)`, `fov 35`, near 0.1, far 40.
`scene.background = --bg`; `scene.fog = new THREE.Fog(--bg, 9, 22)`.

**Wall** (`wall.ts`): one `InstancedMesh` of `BoxGeometry(0.92, 0.56, 0.03)` with
`MeshStandardMaterial({ map: tileTexture, color: 0xffffff, roughness: 0.62, metalness: 0.08 })` and
per-instance colour (`instanceColor`) for tinting. Tiles sit on a slice of a cylinder: radius 14, centred at
`(0, 0, 6)`, so the wall curves gently away at the edges. Grid spacing 1.0 × 0.66. Each tile gets a fixed random
z jitter of ±0.12 and tilt of ±1.5° (seeded random with seed 7, so it looks the same on every load).
Tier A: 40 columns × 30 rows (1,200 tiles). Tier B: 20 × 15 (300).

**Lens** (`lens.ts`):
- Ring: `TorusGeometry(1.6, 0.035, 12, 96)`, `MeshStandardMaterial({ color: --control-edge, metalness: 0.6, roughness: 0.3 })`.
- Disc, tier A: `CircleGeometry(1.57, 64)` with
  `MeshPhysicalMaterial({ transmission: 1, thickness: 0.6, roughness: 0.08, ior: 1.45, color: 0xe6eef7, attenuationColor: 0x5ce1f5, attenuationDistance: 3 })`.
- Disc, tier B: `MeshBasicMaterial({ color: --accent, transparent: true, opacity: 0.06, depthWrite: false })`
  plus a second torus 0.6% wider with `opacity: 0.25`, additive blending, as the rim glint.
- **Magnify effect (both tiers, done on the CPU, cheap):** every frame the lens has moved more than 0.002, for tiles
  whose centre is within 1.7 of the lens centre on the wall, set z offset `+0.28 * (1 - d/1.7)^2` and lerp their
  colour 35% toward `--text`. Update only the matrices that changed, then set `instanceMatrix.needsUpdate`.

**Light:** exactly one key light from the upper left, matching DESIGN.md: `DirectionalLight(0xe6eef7, 1.15)`
at `(-4, 6, 5)`, plus `HemisphereLight(0xe6eef7, 0x0a1424, 0.35)`. No shadows (too costly; not needed).

**Scan line** (`scan.ts`): a `PlaneGeometry(16, 0.08)` with a tiny `ShaderMaterial`, additive, no depth write:
```glsl
// fragment
uniform float uAlpha; uniform vec3 uColor; varying vec2 vUv;
void main() {
  float core = smoothstep(0.5, 0.0, abs(vUv.y - 0.5));        // brightest in the middle row
  float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x); // fade at both ends
  gl_FragColor = vec4(uColor, core * ends * uAlpha);
}
```
Vertex shader: pass `uv` to `vUv`, standard projection. `uColor = --accent`, `uAlpha` max 0.55.

**Scene states** (`Scene.setState`), driven by the app:
| State | When | What the scene does |
|---|---|---|
| `intro` | first load only | M1 |
| `idle` | default | lens follows pointer (M2) or drifts (M3) |
| `typing` | textarea focused and not empty | lens eases to rest at the lower left, drift amplitude halves. Calm while the user writes |
| `loading` | request in flight | M5 scan |
| `result` | response arrived | M6 tiles lift, one per `results[]` entry, coloured by outcome |
| `error` | API error or network failure | scan stops; lens dims to 50% for 400ms then returns to `idle`. No red flash |

## 5. Layout, section by section

All page content is normal DOM in normal document flow, scrolling over **one fixed full-screen `<canvas>`**
(`position: fixed; inset: 0; z-index: 0; pointer-events: none`). Content sits at `z-index: 1`. The canvas never
catches clicks.

Desktop grid at 1440: 12 columns, margins 72, gutter 24, column width 86. Column *n* starts at
`x = 72 + (n−1) × 110`. All x values below are at 1440 and scale with `--u`; all y values are from the top of
the page at 1440×900.

### 5.1 Header (every view)
| Element | 1440×900 | Phone 390×844 |
|---|---|---|
| Header bar | y 0–72, full width; transparent at top, glass bar after 24px scroll | y 0–56 |
| Wordmark "Asli" + lens icon | x 72, vertically centred, 24px, weight 800 | x 16 |
| Sample-data pill (only when the API says sample) | centred at x 720, height 32, amber text and 1px amber border on transparent, icon + "Sample data: these are made-up records" | moves to its own row y 56–88, x 16, full width |
| Nav: "How it works" · "Saved check" · "Privacy" | right-aligned, ends at x 1368, 16px, gap 32 | collapsed into a "Menu" button at x 374 right edge; opens a full-width glass sheet |

### 5.2 Hero (home, first screen)
| Element | 1440×900 | Phone 390×844 |
|---|---|---|
| Hero block | y 72–900 (min-height 100svh minus header) | flows, no min-height |
| Headline "Check the tip before you pay." (h1) | columns 1–5: x 72–598, top y 176, display size, max 4 lines | x 16–374, top y 104 (y 136 with sample pill), 40px, max 4 lines |
| Lead (one sentence) "Paste a message or upload a screenshot. We check each claim against copies of the SEBI register and NSE's list of shares, and show you the evidence." | x 72–598, 32px below the headline | 16px below the headline |
| "Checked against" line from `GET /v1/sources`: list names, "as of" dates, sample flag | x 72–598, 24px below the lead, small, muted | 12px below the lead |
| **Input glass panel** | columns 7–12: **x 732–1368 (636 wide), y 136–764** | **x 16–374, starts 24px below the "Checked against" line**, height auto |
| Gap between headline column and panel | **134px at 1440, never under 48px** (see the rule below) | panel is below the text, never beside it |
| Lens rest position (scene) | projected to about x 300, y 690, below the lead, inside columns 1–5 | not shown in tier C; in tier B, behind the headline at 40% scene opacity |
| Scroll hint | none. No "scroll down" arrow, no bouncing chevron | none |

**The no-collision rule.** Between 1024px and 1279px wide, the headline uses columns 1–6 and the panel columns
8–12 of a 12-column grid with 32px margins. Below 1024px, the layout is one column. This is built with CSS grid
(`grid-template-columns`), never with absolute positioning or negative margins. The panel is in the same grid
row as the text block and both have `min-width: 0`. The headline has no `white-space: nowrap`.

**Inside the input panel** (padding 32 at 1440, 16 on phone; children stacked with these gaps):
1. Mode switch "Paste text" / "Upload screenshot": 48 tall, full width. A `role="radiogroup"`; arrow keys move.
2. 16 gap. Text area, 240 tall on desktop and 200 on phone, resizes vertically up to 400. Placeholder:
   "Paste the message here, for example: Adviser: … Reg no INA… Buy NSE: …". Live count "0 / 4,000" bottom right.
   In screenshot mode the same box becomes the file drop: "Choose a screenshot (PNG, JPG or WebP, under 5 MB)",
   with a thumbnail and the file name once chosen, and a "Remove" button.
3. 16 gap. Consent checkbox, unticked: "Save this check for 30 days so I can look it up or delete it later",
   with a "How we handle data" link to `/privacy`.
4. 24 gap. Primary button "Check this tip", full width, 56 tall. Disabled with `aria-disabled` and a visible
   reason ("Paste a message first") when empty.
5. 12 gap. Small muted line: "Takes a few seconds. We don't keep your message unless you tick the box."
6. "Try an example" row (small, secondary): three text buttons that fill the box with the sample inputs from
   section 10. Label them by what they show: "A tip with a warning sign", "A tip whose records match",
   "A tip we can't confirm". They are clearly labelled as examples.

### 5.3 Result (home, appears below the hero only after a check)
Rendered into the DOM only when there is a response. On arrival: `lenis.scrollTo('#result', { offset: -88 })`
(or `element.scrollIntoView()` when Lenis is off), then focus moves to the verdict heading
(`tabIndex={-1}`), and the verdict is announced in an `aria-live="polite"` region.

| Element | 1440 | Phone |
|---|---|---|
| Section | starts after the hero, padding-top 112 | padding-top 48 |
| Verdict sheet (glass) | columns 1–8: x 72–938 | x 16–374 |
| Inside: verdict icon + word (verdict size, verdict colour) + summary + the "not a safety guarantee" line on match + `data_notice` in an amber Notice | stacked, gap 16 | same |
| Evidence cards, one per claim, inside the sheet | full sheet width, gap 12. Each: outcome icon + word, claim type in words, the `claimed` text, `explanation`. Then a `<details>` "Evidence and limits": source, as-of date, sample flag, record fields as a `<dl>`, and `limits` | same |
| Side column (sticky, top 112) | columns 10–12: x 1032–1368. "What we did not check" list, then the saved-check card if `stored` is present | below the sheet, not sticky |
| Saved-check card (`TokenReveal`) | Check ID and access token, each with a Copy button; "Save these now. We can't show the token again."; expiry date | same |
| Actions | "Check another tip" (scrolls to the top, clears the form, focuses the text area) and "Delete this saved check" when stored | full-width buttons |
| Disclaimer | the API's `disclaimer`, verbatim, small, under the sheet | same |

The scene's lifted tiles (M6) sit in the **right third** of the viewport at 1440 (behind columns 10–12, above or
below the side column) and never behind the verdict sheet. On phones in tier B they sit above the sheet's top
edge, at 30% opacity.

### 5.4 How it works (home, after the result or after the hero when there's no result)
A 300vh-tall section on desktop with a sticky 100vh stage. The scroll position inside it (0→1) drives the camera
through three stops (M7). The stage's text sits in columns 1–5 (x 72–598) and changes at 0.33 and 0.66:
1. **Read.** "We read the message. Rules pull out registration numbers, share names, phone numbers, emails,
   UPI IDs and links. If you send a screenshot, a model only copies the text out of it; it never decides the result."
2. **Check.** "Each claim is matched against the copy of the official list it belongs to: SEBI's register of
   intermediaries, or NSE's list of shares. We say which list and how old our copy is."
3. **Report.** "You get one result per claim, with the record we found and what we could not check. A warning is
   a reason to stop and verify, not proof of fraud."
Each step text is a real `<h3>` + `<p>`, all three in the DOM at once (screen readers read all three), and only
visual opacity changes. On phones and under reduced motion: no sticky stage, three plain stacked blocks, static scene.

### 5.5 Saved check (`/saved`)
One glass panel, columns 4–9 (x 402–1038), top y 176. Fields: Check ID, Access token (type password with a
"Show" toggle), "Look up" button. Result: verdict word, claims list, created and expiry dates, "Delete this
check" (asks to confirm in the page, not with `window.confirm`). States: not found or expired ("We couldn't find
that check. It may have expired or been deleted."), 429, network error. Phone: x 16–374, top y 104.

### 5.6 Privacy (`/privacy`)
Plain reading page, columns 3–10, no glass, scene at 30% opacity, Lenis on. Content from the backend's
`docs/PRIVACY.md`, rewritten in plain words: what is processed, nothing stored without the box ticked, 30-day
expiry, how to delete, the screenshot model note, contact to be filled by the team.

### 5.7 Footer (every view)
y after content, padding 48. Left: "Early prototype, not refined. Not legal or investment advice." Right:
"Sources: SEBI, NSE (copies loaded by the team; see dates above)". Never "© 2027 Asli Inc. All rights reserved."

## 6. Motion

All numbers live in `src/scene/config.ts` (given). **Frame-rate-independent damping** everywhere:
```ts
// f = per-frame factor tuned at 60fps; dt in ms
const k = 1 - Math.pow(1 - f, dt / 16.67);
value += (target - value) * k;
```
Clamp `dt` to 50ms, so a tab that comes back from the background doesn't jump.

| ID | Name | Exact behaviour |
|---|---|---|
| **M1** | Intro (first visit only) | Tiles start at z −4 behind their places and opacity 0; each arrives over 900ms with `easeOutCubic`, staggered by `(row + col) × 6ms` (capped at 700ms total spread). The lens fades in from 0 to 1 over 500ms starting at 400ms. The camera dollies from z 9.5 to 8 over 1,400ms `easeOutQuart`. Runs alongside the DOM, which is already usable |
| **M2** | Pointer parallax | Camera target `x = px × 0.35`, `y = py × 0.20` (px, py in −1…1 from the viewport centre), damping f = 0.06. Lens target follows the pointer projected onto the wall plane, f = 0.10, kept inside the hero's left half on desktop |
| **M3** | Idle drift | After 3s without pointer movement, or on touch devices: lens follows a Lissajous path `x = 2.2·sin(t·0.00021)`, `y = 1.1·sin(t·0.00033 + 1.2)` around its rest point. Amplitude halves in `typing` |
| **M4** | Button and panel response (DOM) | Button `:active` scale 0.97, 120ms ease-out. Panel focus-within: border goes to `--control-edge`, 160ms. No hover lift on panels |
| **M5** | Loading scan | Scan line sweeps the wall top to bottom in 1,400ms `easeInOutSine`, loops while loading; the lens follows it at f = 0.12. In the DOM, the button shows "Checking…" with a 2px `--accent` progress bar of indeterminate width; it has no fake percentage. After 8s add the text "Still working. Screenshots take longer." |
| **M6** | Result lift | For each claim (up to 6), pick the tile nearest a slot in the right third of the view. It moves forward to z −2.2 over 700ms `easeOutBack(1.2)`, staggered 90ms, and its colour lerps to the outcome colour (match cyan, warning coral, can't-confirm amber) at 70% mix. Others dim to 55%. The DOM verdict sheet rises 8px and fades in over 240ms `cubic-bezier(.2,.8,.2,1)` at the same moment. On "Check another tip", it all reverses over 400ms |
| **M7** | How-it-works camera | Progress p in 0…1 through the section. Stops: Read `p=0` camera `(−2.5, 0.6, 3.2)` looking at one tile close up; Check `p=0.5` camera `(0, 0, 8)` with the scan line sweeping at 0.35 alpha; Report `p=1` camera `(2.2, −0.4, 5.5)` looking at three lifted tiles. Between stops, `smoothstep` on p, then damping f = 0.08. Drive p from `section.getBoundingClientRect()` every frame, so it works with or without Lenis |
| **M8** | Lenis smooth scroll | `new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true, syncTouch: false, anchors: { offset: -88 }, prevent: (node) => node.closest('textarea, [data-lenis-prevent]') !== null })`. Call `lenis.raf(time)` from the same frame loop as the scene; in tier C there is no scene loop, so use `autoRaf: true`. Import `lenis/dist/lenis.css`. `syncTouch` stays false: phones keep native scrolling |
| **M9** | Preloader | Full-screen `--bg` layer with the wordmark and a 1px line that grows with **real** progress: font loaded (1/3), scene module imported (2/3), first frame rendered (3/3). **Hard cap 900ms**: when it's reached, the preloader fades out over 240ms whatever has loaded, the poster shows, and the scene cross-fades in later (600ms). First visit per session only (`sessionStorage`). Any key or click skips it. Never shown in tier C or under reduced motion. The text area is in the DOM underneath it the whole time |

**Frame budget.** Per frame on tier A: one render, at most 1,200 instance matrix updates (only the changed ones),
no allocations inside the loop (reuse `Vector3`, `Matrix4`, `Color` objects made once).

## 7. Reduced motion and other preferences

`prefers-reduced-motion: reduce`:
- No Lenis (native scrolling). No preloader. No M1, M2, M3, M5 movement, M6 movement or M7 camera moves.
- The scene renders **one still frame** at the idle pose and stops its loop. On result, it renders one more still
  frame with the tiles already lifted and coloured, then stops again.
- DOM changes appear instantly. The progress bar becomes static text "Checking…".

`prefers-reduced-transparency: reduce`, `forced-colors: active`, or no `backdrop-filter` support → solid panels.

A "Motion: on / off" toggle in the footer stores the choice in `localStorage` (this is a preference, not personal
data) and does the same as reduced motion.

## 8. Performance tiers and fallback

`tier.ts` decides once at start-up:
| Tier | When | What runs |
|---|---|---|
| **C (poster)** | no WebGL2, or `navigator.connection?.saveData`, or `deviceMemory ≤ 2`, or `hardwareConcurrency ≤ 2`, or the user turned motion off | No three.js download at all. CSS poster from section 3. Lenis only if motion is allowed |
| **B (light)** | coarse pointer, or viewport under 1024px, or `deviceMemory ≤ 4` | 300 tiles, basic lens disc, pixel ratio capped at 1.0, **30fps** (render every second frame), no transmission, `antialias: false` |
| **A (full)** | everything else | 1,200 tiles, transmission lens, pixel ratio capped at 1.75, `antialias: true`, 60fps |

`deviceMemory` and `connection` are not available in every browser. Treat missing values as "unknown" and don't
downgrade for that reason alone.

**Runtime guard.** After M1 finishes, average the frame time over 120 frames. Tier A over 22ms → switch to B.
Tier B over 40ms → switch to C (dispose the scene, show the poster). Never switch back up in the same session.
Log the decision once in dev.

**Always:** `renderer.setAnimationLoop(null)` on `visibilitychange` to hidden, and restart it when visible.
Stop the loop when the canvas is fully covered (on `/privacy` at the bottom of the page you can leave it running
at 30% opacity, it's cheap in B). Load three.js with `import()` only **after the first paint** of the form
(`requestIdleCallback`, falling back to `setTimeout(…, 200)`), so the tool never waits for the 3D.

**What this honestly costs on phones.** three.js adds a large chunk of JavaScript (check the real number with
`npx vite build` and write it in the README). On a mid-range Android, tier B may or may not hold 30fps; nobody
has measured it yet. Measure it on a real phone with Chrome remote debugging (Performance panel, 10s of scroll and
one check), write down what you saw, and if it stutters, make phones use tier C. A smooth poster is better than a
choppy scene for the person this is for.

## 9. States (every one must exist and be reachable)

| State | Where | What the user sees |
|---|---|---|
| Empty | input | Placeholder, disabled button with the reason |
| Too long | input | Count turns coral at 4,000; "That's over 4,000 characters. Paste just the tip." |
| Wrong file | input | "That file isn't a PNG, JPG or WebP." / "That file is over 5 MB." Checked before upload |
| Loading | input + scene | M5; button "Checking…"; the input is read-only, not cleared |
| Result: match / warning / can't confirm | result | Section 5.3 with the right colour, icon and word |
| Sample data | everywhere | Header pill; `data_notice` in the verdict sheet |
| No claims found | result | The API returns "Can't confirm" with `not_checked`; show it plainly: "We couldn't find anything we can check in this message." |
| 400 / 422 | input | The API's `message`; field problems from `details` next to the field |
| 413 | input | "That's too big to check. Paste just the tip, or use a smaller screenshot." |
| 415 | input | "That file type isn't supported." |
| **429** | input | "You've checked a lot in a short time. Try again in N seconds." N comes from `Retry-After` and counts down live; the button re-enables at 0. This is a real countdown from the server, not a sales countdown |
| 503 image reading off | input | "Reading screenshots is switched off right now. Paste the text instead." and switch the mode with one click |
| 500 / network / timeout | input | "Something went wrong on our side." + "Reference: {request_id}" + "Try again". Never a stack trace |
| Saved check: stored | result | TokenReveal |
| Saved check: not found / expired / deleted | `/saved` | Section 5.5 copy |
| API unreachable at start | header | `GET /v1/sources` fails → muted line "Can't reach the checking service right now." and the button still works (it will show the network error) |
| No JS | page | `<noscript>`: "Asli needs JavaScript to check a tip." |

## 10. Build order (with which skill to run at each step)

Skills and their install commands are in `SKILLS_SETUP.md`. Approve every install yourself; read what it adds.
**Do steps 1 to 4 first and commit. That is a complete, shippable flat version.** Everything after it is additive.

| Step | Do | Skill |
|---|---|---|
| 0 | Write `FRONTEND_SPEC.md` from this prompt (routes, states, components, scene states). Have it reviewed with no prior context | EGM `/egm` |
| 1 | Tokens and base CSS from DESIGN.md; check the glass tokens against it | impeccable `shape`; frontend-design (token plan) |
| 2 | `api/client.ts` + every state in section 9, with plain solid panels, no 3D, no Lenis | frontend-ui-engineering |
| 3 | Layout from section 5 with CSS grid; run the overlap test (section 11) at every size | frontend-ui-engineering; Emil `fix-layout-shift` |
| 4 | Glass panels, solid fallbacks, poster (tier C). **Commit: "flat version".** | impeccable `critique`; taste-skill direction check |
| 5 | `Scene.ts`: wall, lens, light, fog, tier B first, then A. StrictMode cleanup test | (no skill; follow sections 4, 8) |
| 6 | States `intro`, `idle`, `typing`, `loading`, `result`, `error`; M1–M6 | Emil `animate` |
| 7 | Lenis (M8), how-it-works camera (M7), preloader (M9), reduced motion (section 7) | Emil `animate`, `review-animations` |
| 8 | Runtime guard, visibility pause, lazy import, bundle size in README | `web-perf` if you have it; otherwise Lighthouse in Chrome |
| 9 | Worst-case content: 6 claims, 4,000-character input, long names, 320px wide, 200% zoom | Emil `break-ui` |
| 10 | Accessibility and hardening pass | impeccable `audit` + `harden`; ECC `frontend-a11y` (read only) |
| 11 | Copy pass: plain, calm, no hype, exact API labels | taste-skill `taste-copywriting` |
| 12 | Final review and slop check | impeccable `polish`; `npx impeccable detect src/`; frontend-design critique |

**Sample inputs for testing** (they match the backend's SAMPLE data):
- Warning: `Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER. Call 9876543210`
- Records match: `Adviser: Asha Rao Advisory INA990000101 buy #SMPLTECH`
- Warning: `INH990000202 buy NSE: SMPLBANK`
- Can't confirm: `Guaranteed 40% monthly returns, join now`

## 11. Done when

- [ ] On 1440×900, 1280×720, 1024×768, 390×844, 360×740 and 320×640, and at 200% zoom on 1440, the h1's box and the
      input panel's box don't intersect, and no text is clipped. A Playwright test proves it:
      ```ts
      for (const [w, h] of [[1440,900],[1280,720],[1024,768],[390,844],[360,740],[320,640]]) {
        await page.setViewportSize({ width: w, height: h }); await page.goto('/');
        const a = await page.locator('h1').boundingBox(); const b = await page.locator('[data-testid=input-panel]').boundingBox();
        const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
        expect(overlap, `${w}x${h}`).toBe(false);
      }
      ```
- [ ] At 1440×900 the input panel's top is within 2px of y 136 and its left within 2px of x 732; on 390×844 the
      panel is x 16–374.
- [ ] The text area can be typed into before three.js has loaded (test with the network throttled to Slow 4G).
- [ ] All four sample inputs give the expected verdict, with evidence, limits and not-checked shown verbatim.
- [ ] Every state in section 9 is reachable (fake 429, 413, 503 and 500 with a mock server or by changing backend limits).
- [ ] Saved check: store, look up, delete, look up again → not found.
- [ ] Keyboard only: mode switch → text area → consent → Check → focus lands on the verdict → evidence `<details>`
      open with Enter. Focus ring visible everywhere.
- [ ] Reduced motion: no Lenis, no movement, one still frame. Motion toggle does the same.
- [ ] Tier C forced (`?tier=c` in dev) shows the poster and no three.js request in the Network panel.
- [ ] Tab hidden for 10s → no frames rendered (check with the Performance panel).
- [ ] StrictMode: 20 route changes → no growth in `renderer.info.memory`.
- [ ] On tier A desktop, 10s of scrolling and one check: frame time mostly under 16.7ms (write the measured result
      in the README, whatever it is).
- [ ] No fake stats, no testimonials, sample pill visible, footer line present, "not a safety guarantee" line
      under every match.
- [ ] `npx impeccable detect src/` has no unresolved findings, or each one has a written reason.

## 12. Risks and fallback plan (what to cut first)

If time runs short, cut from the top of this list. Each cut leaves a working, honest page.
1. **Transmission lens** → tier B disc everywhere (saves the most GPU).
2. **How-it-works camera (M7)** → three static blocks; the scene stays idle.
3. **Preloader (M9)** → none; the scene simply fades in.
4. **Result lift (M6)** → the scene dims to 55% on result; the DOM carries the result anyway.
5. **The whole scene** → tier C poster for everyone. You still have glass panels, every state and the full flow.
   That flat version (end of step 4) is the floor. Never cut states, honesty rules or accessibility to keep 3D.

Known risks: three.js bundle weight on mobile data; `backdrop-filter` cost on low-end Android (solid fallback
covers it); transmission rendering differences across GPUs; judges opening the link on a weak laptop (the runtime
guard covers it); the backend running on SAMPLE data (the pill and `data_notice` say so; load the real lists
before the demo if you can).

## 13. Make it yours

- Hindi and Kannada: add Noto Sans Devanagari and Noto Sans Kannada as self-hosted fallbacks, translate the
  copy (not the API's verdict labels until the backend supports it), and re-check line heights.
- A "Share this result" button that copies a plain-text summary (verdict, claims, list dates, disclaimer) for
  WhatsApp. No image, no link that leaks the access token.
- Replace the tile texture's bars with the outcome icon when a tile lifts (still drawn in code).
- Once real data is loaded, show the real "as of" dates prominently; it is the strongest trust signal you have.
