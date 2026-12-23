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
| `EvidenceCard` | Full-width card inside the verdict sheet, 12px radius, outcome icon + coloured outcome word (no coloured border), left icon + claim + outcome word; expands (`<details>`) to explanation, limits, source, as-of date, record fields as a definition list |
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
- `prefers-reduced-motion: reduce` (or the footer toggle) → no Lenis, no preloader, no three.js download: the still CSS poster is shown, results appear instantly.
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

## 9. Colour balance: the 60-30-10 rule
- **60% base:** `--bg` navy (page and the 3D scene's fog/clear colour). The wall tiles are `--raised` but sit in fog, so they read as base.
- **30% secondary:** glass and solid surfaces (`--glass-fill`, `--surface`, `--raised`) for the input dock, verdict sheet, evidence cards, saved-check panel, header bar.
- **10% accent:** `--accent` cyan, used for the one primary button per view ("Check this tip"), the focus ring, links and the lens rim. Nothing else is cyan except the "Records match" outcome.
- Verdict colours (coral, amber, cyan) appear only on verdict words, their icons, and the lifted tiles. They are meaning, not decoration, and never fill large areas.
- Graphics are colour-matched: the scene uses only token colours (tiles `--raised`/`--rule`, lens `--control-edge`/`--accent`), so the 3D and the DOM read as one picture.

## 10. The "modern" brief, answered
1. **Font:** Schibsted Grotesk variable only (weights 400/600/700/800). No second family, no serif.
2. **Hierarchy (what the eye hits first):** (1) the headline "Check the tip before you pay.", (2) the input dock and its cyan "Check this tip" button, (3) the "checked against" line with list dates. After a check: (1) the verdict word, (2) each claim's outcome, (3) evidence and limits.
3. **Spacing:** the scale in section 4; the hero is about 60% empty (only headline, one sentence, one line and the dock); 112px between sections on desktop, 48px on phone.
4. **Colour roles:** section 9.
5. **Components:** one input dock (mode switch, text box or file drop, consent, button, examples); one verdict sheet holding one evidence card per claim (outcome, claim, explanation, expandable evidence and limits); one side card (what we did not check, saved check); three how-it-works steps (text, no icon cards); one saved-check panel.
6. **CTA:** "Check this tip", full-width at the bottom of the dock, 56px tall, the only cyan fill on the screen. After a result: "Check another tip". On /saved: "Look up". Never an arrow glyph on a button.

## 11. Touch, states, motion principles, optimistic UI
- **Touch targets:** every control is at least 48x48px (44pt on iOS is covered by 48px). Small icons keep their 20px drawing and get invisible padding to 48px. At least 8px between adjacent targets.
- **The 10 states** are all designed (see the prompt, section 9): empty, loading, error, offline, slow network (real upload progress for screenshots; honest "still working" text for text checks), nothing to check, permission denied (clipboard read blocked, wrong access token), saved check expired or not found, inline validation, success with the next step.
- **Animation principles used, and where:** anticipation (the button presses down before the scan starts), slow-in/slow-out (all eased), follow-through (lifted tiles overshoot slightly and settle), arcs (the lens moves on curved Lissajous paths), staging (other tiles dim so the claim tiles lead), snappy timing (DOM feedback 120-240ms), exaggerated feedback only on press (scale .97). Not used: squash and stretch (it would make records look rubbery).
- **Optimistic UI only where it can't mislead:** deleting a saved check (removed at once, restored with an error if the server refuses), copy buttons. **A verdict is never shown before the server answers.** Duplicate submissions are blocked while a request is in flight.
- **Removed AI tells:** no arrows on buttons, no dots between words, no eyebrows, no cream, no italic accent word, no sparkles, not everything in a card, no "quiet", no numbered section labels, no pulsing dots, no blurred glows, no serif, no coloured left borders (evidence cards show the outcome with an icon and a coloured word instead), no three-icon-card rows, no pill above the headline (the sample-data pill lives in the header), no "real", no made-up stats, no two-word sentences, no fade-in-on-scroll sections, no dithering.

## 12. v3 "Aurora glass" (19 Dec 2026, user's request: "too boring, make it a 10/10 3D site, use glassmorphism")
Reason: v2 was a single prompt box with nothing around it, so it read as a beginner page. v3 makes it a
full landing page that still puts the checker first. **Where v3 conflicts with sections 2, 4, 6 and 10,
v3 wins.** Everything that protects the task still stands: accessibility floor (section 7), verdict
words + icons + colour, copy rules (section 8), tiers A/B/C, reduced motion, "a verdict is never shown
before the server answers".

- **Page structure:** hero (headline, two buttons, 3D orb) → marquee of what is checked → checker
  (`#checker`, the same form as before) → result → bento features → how it works (scroll-scrubbed camera) →
  signs of a scam → numbers → FAQ → final call to action → footer. Words for the new sections live in
  `src/views/landingCopy.ts` (one file to edit); no invented numbers or customers.
- **Palette addition:** gradient `--grad` (cyan `#5CE1F5` → blue `#6EA8FF` → violet `#B79CFF`) for the primary
  button, the headline's second line and the stat numbers. Verdict colours are unchanged and still only mean something.
- **Glass:** `.glass` (panels with text: input dock, result sheet, bento, FAQ, CTA, how-it-works), `.glass-lite`
  (small decorative chips and marquee). Both keep fill ≥ .6 and a solid `--surface` fallback; the dock has a
  rotating gradient edge (`.glow-border`). Header turns into an 82% glass bar after 24px.
- **3D:** `src/scene/hero3d.ts`: glass orb (transmission + iridescence on tier A, plain translucent on tier B), glowing
  core, wire cage, two rings, three orbiting evidence cards, dust. The orb sits in the hero's empty visual column
  (measured from `.hero-visual`, so it never goes behind text), rises away on scroll, and returns behind the bottom edge of
  the final card. It spins faster while checking and turns coral/amber/cyan to match the worst outcome.
  The old record wall and lens stay as the backdrop.
- **Interaction:** `src/ui/Fx.tsx`: pointer tilt + cursor sheen on `.tilt` cards, hero chips parallax, scroll reveal,
  count-up numbers. All off on touch devices and when motion is off (`html.motion-off`).
- **Aurora:** three blurred colour blobs behind the canvas (`.aurora`), decorative only.
- Tier C poster gets a CSS orb. Contrast test strips `.grad-text` fills (they are painted as a background).
