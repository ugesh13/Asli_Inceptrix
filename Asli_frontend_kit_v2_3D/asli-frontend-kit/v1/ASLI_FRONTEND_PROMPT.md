# Asli frontend: the build prompt for Claude Code

**How to use:** put `PRODUCT.md`, `DESIGN.md`, `SKILLS_SETUP.md` and `src/api/types.ts` from this kit
into a new folder `asli-frontend/` next to `asli-backend/`. Install the skills in SKILLS_SETUP.md that
you approve. Start the backend (`uvicorn app.main:app --reload`). Open Claude Code in `asli-frontend/`
and paste everything below the line. Work through it one step at a time; don't paste "build everything".

---

You are building the web frontend for **Asli**, an early, unrefined hackathon prototype. Read
`PRODUCT.md`, `DESIGN.md`, `SKILLS_SETUP.md` and `src/api/types.ts` first. They are the brief. Where
any skill, template or habit disagrees with them, those files win.

## What Asli does
A person pastes an investment tip (or uploads a screenshot of one). The backend checks its claims
against copies of the SEBI intermediary register and NSE's listed-equity list and returns a verdict:
**Records match**, **Warning sign** or **Can't confirm**, with evidence per claim. Fixed rules decide.
The frontend's job is to make that answer understandable in five seconds and verifiable in thirty,
without ever making it sound like a safety guarantee.

## Hard rules (do not break, even if a skill suggests otherwise)
1. **No new claims.** Only show text the API returns, plus the fixed UI copy in this prompt. No
   accuracy %, no user counts, no testimonials, no "trusted by", no "AI-powered" badge, no countdown,
   no fake urgency, no stock "secure" shields.
2. **Untrusted text.** `claimed`, record fields and anything echoed from the tip come from scam
   messages. Render as text only. Never use `dangerouslySetInnerHTML`, never build HTML strings, never
   turn them into links.
3. **Honesty labels always visible:** footer "Early prototype, not refined. Not legal or investment
   advice."; the API's `data_notice` (SAMPLE DATA) shown above the verdict whenever present; each
   result's `limits`; the `disclaimer` under every verdict.
4. **Privacy:** nothing leaves the page except the request the user makes. No analytics, no trackers,
   no third-party fonts or CDNs (self-host the font), no cookies, no localStorage of tips. The access
   token is shown once and kept only in memory unless the user presses "Copy".
5. **Consent is opt-in:** the save checkbox starts unticked; leaving it unticked never reduces function.
6. **Accessibility floor** from DESIGN.md §7 is part of "done", not polish.
7. **Stack is fixed:** Vite + React + TypeScript, plain CSS with the custom properties from DESIGN.md
   (one `tokens.css`), no UI kit, no Tailwind, no animation library. Ask before adding any dependency.
   Current versions on npm (18 Dec 2026): react 19.3.1, vite 8.4.4, typescript 7.1.2,
   @vitejs/plugin-react 6.3.1, @fontsource-variable/schibsted-grotesk 5.3.1 (OFL-1.1).

## App map (the whole thing; build nothing outside it)
| Route | View | Purpose |
|---|---|---|
| `/` | **Check** | Headline, mode switch (Paste text / Upload screenshot), input, consent, Check button. Result appears on the same view below the dock |
| `/saved` | **My saved check** | Enter check id + access token → view the stored record, or delete it |
| `/how-it-works` | **Sources and limits** | From `GET /v1/sources`: which lists, as-of dates, sample flag; what v1 checks and does not check |
| `/privacy` | **Privacy note** | The draft privacy text from the backend's docs/PRIVACY.md, "Draft" label until reviewed |
| `*` | Not found | One sentence and a link back to Check |

Navigation: a small text nav (Check · Saved check · How it works · Privacy) is acceptable here because
those are real destinations; do not join meta strings with middle dots anywhere else.

## States to design and build (every one, on the Check view)
| State | Trigger | What the user sees |
|---|---|---|
| Empty | First load | Headline, one sentence of what to paste, input with an example placeholder ("Paste the whole message, including any registration number"), disabled Check |
| Typing | Input has text | Character count `n / 4,000`; Check enabled |
| Too long | > 4,000 chars | Count turns `--warning`, message linked by `aria-describedby`, Check disabled |
| Image chosen | File picked | Thumbnail (alt "Screenshot you chose"), name, size; reject non-PNG/JPEG/WebP and > 5 MB before upload |
| Loading | Request in flight | Button shows "Checking…" with `aria-busy`, input locked; skeleton of the verdict sheet at its final size (no layout shift); no spinner-only state |
| Result | 200 | VerdictSheet: verdict word, summary, data notice, evidence slips (warnings first, then can't confirm, then matches), "What we did not check", disclaimer, "Check another message" |
| Nothing to check | 200 with `results: []` | Can't confirm + the API summary + a hint: "Look for a SEBI registration number (it starts with IN) or a share name, and paste again" |
| Saved | 200 with `stored` | TokenReveal block after the verdict |
| Rate limited | 429 | Notice: "Too many checks in a minute. Try again in N seconds." N from `Retry-After`, counting down in plain text (this is a real wait, not fake urgency); Check disabled until 0 |
| Screenshot reading off | 503 `image_reading_unavailable` | Notice with the API message and a button that switches to Paste text, keeping focus sensible |
| Too large / wrong type | 413 / 415 | API message under the input |
| Validation | 400 | "Something in the request was not valid" + reference id |
| Server / network | 500, fetch failure, timeout (20 s) | "We could not finish the check. Your message was not saved." + Try again + reference id |

Saved view states: empty form, loading, found (shows stored verdict and minimised results, expiry
date, Delete button with a confirm step that states what will be deleted), deleted ("Deleted. We no
longer hold this check."), not found (one message for wrong id or wrong token; do not hint which).

## Data shape
Use `src/api/types.ts` as the only contract. Write `src/api/client.ts` with `checkText`, `checkImage`,
`getSaved`, `deleteSaved`, `getSources`, each returning `{ok: true, data} | {ok: false, error}` where
`error` is `ApiErrorBody["error"]` plus `retryAfter?: number`. Base URL from `VITE_API_BASE`
(default `http://127.0.0.1:8000`; the backend's CORS allowlist already includes
`http://localhost:5173`). Send only the fields in the types (the API rejects unknown fields).

## The look: premium, not generated
**Hero style chosen: "basic, but not basic".** A dark, calm navy page with one huge headline, because
Asli sells on trust, not novelty. Marquee, colour-switch, wardrobe and stat heroes are wrong here (a
stat hero would need numbers we can't claim).

Apply the six premium steps, translated for a tool:
1. **One bold typeface, edge to edge:** Schibsted Grotesk 800 at `clamp(3rem, 9vw, 7.5rem)`, the
   headline "Check the proof before you pay." set across the full width on desktop, tight tracking.
2. **One hero object with real depth, overlapping the type:** the input dock / verdict sheet sits
   centred and overlaps the bottom of the headline by about 24px, so the type sits behind it.
3. **One directional light and a grounded shadow:** upper-left light expressed only as the 1px top-edge
   highlight and the single shadow in DESIGN.md §4. No glow blobs.
4. **Specs pinned to the corners, ~60% empty space:** the two dataset dates ("SEBI list as of …",
   "NSE list as of …", from `/v1/sources`) in small muted text at the top corners; the rest is air.
5. **One frosted dock:** the input dock is the only translucent element (DESIGN.md §5 `Dock`).
6. **Motion for one moment only:** the verdict arrival and one light sweep (DESIGN.md §6).

## UNSLOP: the tells to remove, and what to do instead
Check every view against this list before saying a step is done. Run `npx impeccable detect src/` too.

| AI tell | Do instead in Asli |
|---|---|
| Arrows on every button ("Check →") | Plain verbs: "Check message", "Delete saved check" |
| Dots between words ("Fast · Free · Private") | Full sentences, or nothing |
| Eyebrows (small caps label over every heading) | Headings stand alone; sentence case |
| Cream / beige backgrounds | Navy `--bg` from the deck |
| One italic or coloured word in the headline | Whole headline one weight, one colour |
| Sparkle icons, magic wands | Three in-house outline icons with meaning (match / warning / unknown) |
| Everything in a card | Evidence slips are flat full-width rows; the page itself is not boxed |
| The word "quiet" (and "seamless", "effortless", "unlock") | Concrete words: "checks", "list", "record", "date" |
| Numbered sections (01 / 02 / 03) | No numbers unless it is a real sequence; the "how it works" page may list the 3 real steps as a plain ordered list |
| Pulsing green "live" dots | No status dots. Dataset dates are plain text |
| Blurry glows behind the hero | One directional highlight and one shadow (DESIGN.md §4) |
| Instrument Serif (or any trendy display serif) | Schibsted Grotesk only |
| Coloured left borders on boxes | Verdict meaning carried by icon + word + text colour |
| Three icon cards in a row | A plain three-line list on How it works |
| Pills/badges above the headline ("New ✨ AI") | Nothing above the headline except the corner dataset dates |
| The word "real" as a selling word | Say what is checked and against which list |
| Made-up stats ("98% accurate", "10k users") | None. Only the I4C figure if ever used, with its source |
| Two-word sentences ("Stay safe. Check first.") | Complete sentences of normal length |
| Sections fading in on scroll | Content is simply there; motion only for the verdict |
| Dithering / grain / noise textures | Flat colour |
Also from the skills you installed: no tracked-out ALL-CAPS labels, no `A · B · C` meta strings, no
monospace data labels, no `→` on links, no identical rounded cards with soft grey shadows, no
purple/indigo, no gradient washes (anthropics frontend-design; addyosmani frontend-ui-engineering).

## Build order (one step per session turn; show me the result before the next)
**Step 0: Spec review (EGM).** Write `FRONTEND_SPEC.md` from this prompt (routes, states, components,
API calls). Run `/egm` (review mode) on it so a no-context reviewer checks it against
`src/api/types.ts`. Fix the findings. No code yet.

**Step 1: Lock the system (frontend-design, then impeccable `shape`).** Using the
`frontend-design` skill's two-pass method, restate the token plan from DESIGN.md and check it against
the brief. Optionally compare with `ui-ux-pro-max`'s `--design-system` search. Then
`/impeccable shape` for the Check view. Do not change DESIGN.md silently: propose edits with reasons.

**Step 2: Direction check (design-taste-frontend).** Ask the taste skill to critique the plan for
generic choices only. Ignore its "eight sections" rule (Asli is a tool). Record decisions in DESIGN.md.

**Step 3: Scaffold.** Vite React TS app, `tokens.css` (every DESIGN.md token as a CSS custom property),
self-hosted font, `src/api/client.ts` with tests for error mapping (429 with Retry-After, 503, 413,
network failure). Use `frontend-ui-engineering` for structure.

**Step 4: Components in isolation.** Build the DESIGN.md §5 components on a `/__components` page
that only exists in dev. Keyboard and focus on each. Then run Emil's `break-ui` on EvidenceSlip and
VerdictSheet with worst-case data (very long names, Devanagari text, 5 claims, empty record).

**Step 5: Check view, input half.** Mode switch, text area, file drop, consent, Check button,
all input states from the table.

**Step 6: Check view, result half.** VerdictSheet, EvidenceSlips (sorted warnings → can't confirm →
matches), Not checked, disclaimer, TokenReveal, and every error state. Test against the running backend
with these inputs (they work with the SAMPLE data):
- Warning: `Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER. Call 9876543210`
- Records match: `Adviser: Asha Rao Advisory INA990000101 buy #SMPLTECH`
- Warning (cancelled): `INH990000202 buy NSE: SMPLBANK`
- Can't confirm: `Guaranteed 40% monthly returns, join now`

**Step 7: The one motion moment (Emil `animate`).** Verdict arrival + single light sweep. Reduced
motion path. Nothing else moves on its own.

**Step 8: Critique and audit.** `/impeccable critique`, `/impeccable audit`, Emil
`review-animations`, `fix-layout-shift` at 360px and 1280px, and the UNSLOP table above. Fix, then
show me a before/after list.

**Step 9: Other views.** Saved check, How it works (from `/v1/sources`), Privacy, Not found.
`/impeccable harden` for edge cases and errors.

**Step 10: Finish.** `npx impeccable detect src/`, Lighthouse accessibility ≥ 95 (report the real
number), keyboard-only walkthrough, screen-reader spot check of the verdict announcement, 320px check.
Then Emil `learn-taste` to write any corrections I made back into DESIGN.md.

## Definition of done (for each step)
Show: what changed (files), screenshots at 360px and 1280px, test output, anything stubbed or skipped,
and which UNSLOP items you checked. Do not call a step done with a failing check. Do not invent
results: if you did not measure something, say so.
