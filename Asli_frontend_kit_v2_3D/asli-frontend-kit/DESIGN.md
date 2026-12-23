# DESIGN.md: Asli design system (LOCKED, v2: 3D + glass)

Set before any screen is built. Change only by editing this file first, with a reason.
Source of the palette: the Asli Round 1 deck (navy, cyan, amber, coral). Every text pairing below was
contrast-checked with the WCAG formula (ratios against `--bg` #0A1424 unless noted).

## 1. Direction
"A lens over the records, at night." Calm, exact, high-contrast navy. Behind the page, a real-time 3D wall of
record tiles recedes into navy fog, and a glass lens (Asli) moves over it; when a tip is checked, one tile lifts
out per claim. In front, glass panels hold the tool and the evidence. The product's memorable idea is still the
**evidence card**: each claim is a line of record with its source and date. One bold typeface does the work;
colour is used only for meaning. The 3D is the setting, never the information: everything it shows, the page
also says in words. Full scene spec: `ASLI_3D_FRONTEND_PROMPT.md` sections 4, 6 and 8.

v2 change (18 Dec 2026, user's request): 3D scene, glass panels and smooth scroll added; the v1 "one frosted
dock, no ambient motion" rules are replaced by sections 4 and 6 below.

## 2. Colour tokens
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bg` | #0A1424 | Page | — |
| `--surface` | #0E2238 | Solid fallback for glass panels | — |
| `--raised` | #13304F | Hover/pressed surface, focused row | — |
| `--rule` | #2A5680 | Hairlines and dividers only (decorative) | 2.4 (not for controls) |
| `--control-edge` | #4A7BAA | Input and button borders | 4.1 bg / 3.6 surface (≥3:1 UI) |
| `--text` | #E6EEF7 | Body and headings | 15.8 |
| `--text-muted` | #93A9C0 | Secondary text, dates, limits | 7.6 bg / 5.6 raised |
| `--accent` | #5CE1F5 | Primary action, focus ring, links | 11.9 |
| `--accent-ink` | #0A1424 | Text on accent buttons | 11.9 |
| `--match` | #5CE1F5 | "Records match" (cool, not celebratory green) | 11.9 |
| `--warning` | #FF5C6C | "Warning sign" | 6.1 bg / 4.5 raised |
| `--unknown` | #F5B63A | "Can't confirm" | 10.2 |
| `--sample` | #F5B63A | Sample-data pill | 10.2 |
| `--glass-fill` | rgba(14,34,56,.62) | Glass panels (minimum opacity; never lower) | text 4.5+ kept by section 4 rules |
| `--glass-edge` | rgba(147,169,192,.22) | 1px glass border (decorative) | — |

Rules: no decorative gradients in the DOM, no purple, no green "safe" colour. The 3D scene's clear colour
and fog colour are exactly `--bg`, so it melts into the page. Verdict colour is always paired
with a word and a shape (see icons), never colour alone; the 3D tile tints are decorative and always repeated in text. Pure black/white are not used.

## 3. Type
- One family: **Schibsted Grotesk** (variable, OFL-1.1, npm `@fontsource-variable/schibsted-grotesk`, self-hosted; keep its licence file).
- Scale (rem, 16px base): 0.875 / 1 / 1.125 / 1.375 / 1.75 / 2.5 / clamp(3rem, 9vw, 7.5rem) display.
- Weights: 400 body, 600 labels and buttons, 800 display. Display tracking −0.03em, line-height 0.95.
- Body line-height 1.5, max line length 65ch. `font-variant-numeric: tabular-nums` on dates, reg nos, counts.
- Sentence case everywhere. No ALL-CAPS labels, no letter-spaced eyebrows, no italic accent word.
- Later (Hindi/Kannada): add Noto Sans Devanagari / Kannada as fallbacks; test line heights then.

## 4. Space, shape, depth, glass
- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 72, 112. Nothing off-scale.
- Radius: 8px controls, 16px glass panels, 12px evidence cards.
- Light: exactly one, from the upper left, in the DOM and in the 3D scene (key light at (-4, 6, 5)).
- Glass recipe: `--glass-fill`, `backdrop-filter: blur(20px) saturate(140%)`, 1px `--glass-edge` border,
  top highlight `inset 0 1px 0 rgba(230,238,247,.10)`, one shadow `0 24px 48px -24px rgba(0,0,0,.6)`.
- Glass is used for exactly three things: the input panel, the verdict sheet (with its evidence cards), the
  saved-check panel. The header becomes a thin glass bar after 24px of scroll. Nothing else is glass.
- Text on glass keeps 4.5:1 against the brightest thing the scene can put behind it: lifted coloured tiles stay
  out of the zones behind text panels; fill opacity never below .62; solid `--surface` when `backdrop-filter`
  is unsupported, or under `prefers-reduced-transparency` or `forced-colors`.
- No blurred colour glows in the DOM. Shadows only as above.
- Layout: 12-column grid at 1440 (margins 72, gutter 24). Hero: text in columns 1-5, input panel in
  columns 7-12, built with CSS grid; one column below 1024px. The headline and the panel never overlap at any
  width or zoom (tested; prompt section 11).

## 5. Components (build these first, in `src/ui/`)
| Component | Spec |
|---|---|
| `Button` | Primary: `--accent` fill, `--accent-ink` text, 48px tall, 6px radius, no arrow glyph, `:active` scale(0.97). Secondary: transparent, `--control-edge` border. Disabled: 50% opacity + `aria-disabled` |
| `TextArea` | `--surface` fill, `--control-edge` border, 16px text (prevents iOS zoom), live character count "1,240 / 4,000" with tabular nums |
| `FileDrop` | Same box as TextArea in "screenshot" mode; whole area is a `<label>` for a hidden `<input type=file accept="image/png,image/jpeg,image/webp">`; shows file name, size, thumbnail with alt "Screenshot you chose" |
| `ModeSwitch` | Two-option segmented control "Paste text" / "Upload screenshot", `role="radiogroup"`, arrow keys move |
| `ConsentCheck` | Unticked checkbox + label "Save this check for 30 days so I can see or delete it later" + link to privacy |
| `GlassPanel` | The glass recipe from section 4 with its solid fallback. Used by the input panel, verdict sheet, saved-check panel |
| `VerdictSheet` | Large verdict word (display weight, verdict colour), one-line summary, data notice, then evidence cards |
| `EvidenceCard` | Full-width card inside the verdict sheet, 12px radius, 2px left rule in the outcome colour, left icon + claim + outcome word; expands (`<details>`) to explanation, limits, source, as-of date, record fields as a definition list |
| `NotChecked` | Plain list under heading "What we did not check" |
| `Notice` | Inline banner for sample data, rate limit, errors. Amber or coral text + icon, never a toast that disappears |
| `TokenReveal` | Shows check id + access token once, copy buttons, "We can't show this again" |
| `Icon` | 3 outline icons, 20px, 1.5px stroke, drawn in-house: match = circle with tick, warning = triangle with bar, unknown = circle with question mark. No sparkles, no shields with ticks |

## 6. Motion
- Ambient: the 3D scene is the only ambient motion (lens follows the pointer or drifts slowly). It pauses when
  the tab is hidden and stops completely under reduced motion or the footer's motion toggle.
- Meaningful moments: loading (scan line sweeps the wall), result (one tile lifts per claim, tinted by outcome,
  while the verdict sheet rises 8px and fades in over 240ms `cubic-bezier(.2,.8,.2,1)`), how-it-works (camera
  moves through three stops with scroll).
- Smooth scroll: Lenis 1.3.31, desktop wheel only (`syncTouch: false`), off under reduced motion.
- User-triggered DOM: button press scale .97, `<details>` open 200ms ease-out.
- Never: bouncing scroll hints, pulsing dots, looping DOM animation, fake progress percentages, sales countdowns.
- Every number lives in `src/scene/config.ts`; damping is frame-rate independent.
- `prefers-reduced-motion: reduce` → no Lenis, no preloader, one still frame of the scene, result shown instantly.
- Performance tiers A (full), B (light, phones), C (CSS poster, no three.js). The tool never waits for the 3D.

## 7. Accessibility floor (WCAG 2.2 AA)
Contrast as tabled; visible 2px `--accent` focus ring with 2px offset on every control; full keyboard
path (Tab order: mode switch → input → consent → Check); verdict announced via `aria-live="polite"`
region; focus moves to the verdict heading on result; touch targets ≥ 44px; works at 320px wide and at
200% zoom; form errors linked with `aria-describedby`; `lang="en"` on `<html>`; every image has alt text.

## 8. Copy rules
Use the exact verdict labels from the API: "Records match", "Warning sign", "Can't confirm".
Always show the API's `limits`, `disclaimer` and `data_notice` text verbatim; never shorten them away.
Footer on every view: "Early prototype, not refined. Not legal or investment advice."
