# DESIGN.md: Asli design system (LOCKED, v4: "Hold it up to the light")

Change this file first, with a reason, then `src/styles/tokens.css`.

v4 change (Dec 2026, user's request): the navy and cyan look was replaced. It read as a generic template, and
the glass orb said nothing about the product.

## 1. Direction
You check a banknote by holding it up to the light, then under UV. Asli does that to a tip. The page is lilac
security paper. The one memorable object is a **glass note** printed with a sample tip, over guilloche line-work.
Scrolling into "How Asli checks a tip" puts it under UV: claims light up, the note splits from its record, lines
join each claim to its field, and the one that doesn't match turns red. The text and numbers are the real example
in `labels.ts` and the real sample row, so the picture is true. Everything the 3D shows is also said in words.

## 2. Colour (contrast is measured by `tests/contrast.spec.ts`)
| Token | Hex | Use |
|---|---|---|
| `--bg` / `--surface` / `--raised` | #DAD5F0 / #F3F0FC / #FFFFFF | Paper, solid glass fallback, pressed |
| `--text` / `--text-muted` | #1D1447 / #51487A | Ink |
| `--accent` | #3B1FA8 | Links and focus |
| `--cta` | #FFB000 | Main button and seal only, with ink text |
| `--match` / `--warning` / `--unknown` | #005A78 / #B0102F / #7D4700 | Verdicts, always with a word and an icon |
| `--uv` / `--uv-text` / `--uv-lime` | #160A3A / #EFEAFF / #C8FF4D | The UV section and footer only |

No green "safe" colour. The scene's background colours equal `--bg` and `--uv`.

## 3. Type
One family: **Anek Latin** (OFL, `src/fonts/`, subset, 45 KB). Headlines 800 at 125% width; text at 100% width.
Hindi uses the device's own Devanagari font, so it costs no download. Sentence case; no small caps labels.

## 4. Glass and shape
- Real glass is in the 3D. In the page, `backdrop-filter` is used on the header, input panel and result only,
  because blurring over a moving canvas is the most expensive effect here. Other panes (`.slab`) look like glass
  without blur. Solid fallbacks cover reduced transparency and forced colours.
- Buttons are pills; message-like cards have one square corner, like a chat bubble. Spacing scale unchanged.

## 5. Interaction and motion
- `.tilt` surfaces lean toward the pointer and catch light. Buttons lift. Every hover effect has a focus or tap equivalent.
- Ambient motion is the 3D only. It draws only while one of its stages (`[data-stage]`) or `#how` is on screen.
- `prefers-reduced-motion`, or the footer switch: no smooth scroll, no three.js download, HTML note instead.
- Tiers: A real refraction, B plain glass (phones), C HTML note (no graphics chip, save-data, low memory). A slow
  device drops a tier by itself.

## 6. Speed rules
Pages are built as finished HTML with the CSS inline (`scripts/prerender.mjs`). three.js loads after the page is
usable, in short steps. Hashed files are cached for a year (set in `asli-cf-worker/worker.js`; misses are never cached).

## 7. Accessibility floor (WCAG 2.2 AA)
Contrast as tabled; visible 2px `--accent` focus ring with 2px offset on every control; full keyboard
path (Tab order: mode switch → input → consent → Check); verdict announced via `aria-live="polite"`
region; focus moves to the verdict heading on result; touch targets ≥ 48px; works at 320px wide and at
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
