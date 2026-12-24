# DESIGN.md: Asli design system (v5, "Hold it up to the light")

Change this file first, with a reason, then `src/styles/tokens.css`.

**Why v5 (December 2026).** v4 had the right idea, a tip checked like a banknote, but only the first screen carried
it. Below that came rows of identical rounded glass cards, a result made of stacked outlined boxes, and colours of
the UV scene leaking onto the daylight page. v5 carries the idea through every page: daylight areas are paper and
ink, glass is kept for the two things that lie on top of the paper, and only a few areas are under UV light.
The older looks (navy and cyan, the glass orb, "Aurora glass") are in git history only.

## 1. The idea

You check a banknote by holding it up to the light, then under UV. Asli does that to a tip.

- **Daylight** is most of the site: lilac security paper, ink text, white sheets with an engraved band along the top
  edge, gold foil for the one thing to do next.
- **Under UV** things light up that you couldn't see before: "How Asli checks a tip", your own message in a result,
  and the footer. Nowhere else.
- **The one memorable object** is a sheet of glass printed with a sample tip. Scrolling through "How Asli checks a
  tip" splits it from its record, joins each claim to its field, and turns the one that doesn't match red. The words
  and numbers on it are the real example from `src/views/labels.ts` and the real sample row, so the picture is true.
  Everything the 3D shows is also said in words.

## 2. Colour

`tests/a11y.spec.ts` checks contrast twice: with axe on every page, in English and Hindi; and, because axe can't see
through the 3D, every line of text on the home page against the pixels that are really behind it.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` / `--surface` / `--sheet` / `--raised` | #DAD5F0 / #F3F0FC / #FBFAFF / #FFFFFF | Paper, solid stand-in for glass, sheets, things you type in |
| `--hair` / `--rule` / `--control-edge` | #CFC7EA / #B3A9DB / #7A6CB8 | Lines in a sheet, lines on paper, edges of fields |
| `--text` / `--text-muted` | #1D1447 / #51487A | Ink |
| `--accent` | #3B1FA8 | Links and the focus ring |
| `--cta` | #FFB000 | Gold foil: the main button and the seal, always with ink on it |
| `--match` / `--warning` / `--unknown` | #005A78 / #B0102F / #7D4700 | The three results, always with a word and an icon |
| `--match-tint`, `--warning-tint`, `--unknown-tint`, `--info-tint` | #E0F1F6, #FDE8EC, #FFF3DA, #E9E5FB | Behind a finding or a notice |
| `--uv` / `--uv-text` / `--uv-muted` | #160A3A / #EFEAFF / #C3B8F0 | The UV areas |
| `--uv-lime` / `--uv-hot` / `--uv-amber` / `--uv-aqua` | #C8FF4D / #FF9DB0 / #FFCF7A / #8FEAFF | Marks that light up, in the UV areas only |

Rules: gold means "do this next", so a section has at most one gold button. The header's own button turns gold only
after the form has scrolled away. There is no green, because green reads as "safe" and Asli never says that. The 3D scene's background colours equal `--bg` and `--uv`.

## 3. Type

One family: **Anek Latin** (OFL licence, `src/fonts/`, 45 KB). It was drawn as part of a family for Indian scripts.
Headlines are 800 at 125% width, text is 100% width. Hindi uses the device's own Devanagari font, so it costs no
download, and gets taller lines for the marks above and below.

- Sizes: display `clamp(3rem, 5.3vw, max(5rem, 3.7vw))`, result word `clamp(2rem, 9.6vw, 5.5rem)`, h2
  `clamp(2rem, 3.4vw, 3.25rem)`, h3 22px, lead 20px, text 17px, small 15px. Nothing you need to read is smaller than 15px.
- Lines of text stop at about 65 characters. Sentence case everywhere.
- Until the font has arrived the page uses "Anek Stand-in": the device's Roboto or Arial, scaled to Anek's widths and
  height, so lines break in the same places and nothing jumps.

## 4. Layout

- 12 columns, 1440 to 1760px wide at most, margins 72 / 32 / 16px, gutters 24 / 16px. Spacing scale 4, 8, 12, 16, 24,
  32, 48, 72, 88px (`--s1` to `--s9`).
- Below 1024px everything is one column, in the order in which it is needed: on a phone the result says the word,
  then what to do, then why.
- No two neighbouring sections have the same shape: words beside the note, then form beside examples, a film, a
  printed table, a message with notes in the margin, questions beside help, the note again.

| Screen | What the eye should meet first, second, third |
| --- | --- |
| Home | The headline, "Check a tip", the glass note |
| Checker | The form, "Check this tip", the examples |
| Result | The result word, the sentence under it, "What to do now" |
| Saved check | The two fields, "Look up", checks remembered on this device |
| Privacy | The table of what goes where, then the details |
| Not found | What happened, the way back to the checker |

## 5. Materials

- **Sheet** (`.sheet`): white paper with an engraved band (`--engrave`), corners 8px. For things you read: findings,
  tables, a saved check.
- **Glass** (`.glass`, corners 28px): the header and the form only. `backdrop-filter` over a moving canvas is the most
  expensive effect here, and glass everywhere stops meaning anything. Solid when the person asks for less
  transparency, when the browser can't blur, and in high-contrast mode.
- **Slip** (`Notice`): a tinted strip in the flow of the page, never a floating pop-up, so it can't cover what it is about.
- **Message**: one square corner, as in a chat. Used for every tip, so a tip never looks like a statement by Asli.
- **Buttons** are pills. Only the main one is gold; the light runs over the foil once when you point at it.

## 6. The 3D note

Plain three.js, no downloaded models or pictures. `src/scene/`: `config.ts` has every number, `prints.ts` draws what
is printed on the sheets, `studio.ts` is the light (computed in the shader, so nothing has to be prepared first),
`Scene.ts` moves it, `Poster.tsx` is the same picture in HTML.

- It stands wherever the page has `data-stage="hero | how | result | final"`, and draws only while one of those, or
  the UV section, is on screen and the tab is visible.
- **A** (computers): glass that bends the light. **B** (phones, narrow windows, 4 GB of memory or less): plain glass.
  **C**: the HTML note, for no graphics chip, data saver, 2 GB of memory or 2 processor cores or less, and for people
  who asked for less motion. `?tier=a`, `b` or `c` forces one. A device that turns out to be slow drops a step by itself.
- three.js is fetched after the page is usable and quiet.

## 7. Motion

Motion answers something the person did, or shows one thing changing. There are no sections fading in on scroll.

| What | When | How long |
| --- | --- | --- |
| Light runs down the form (`scan`) | While the server checks | Until it answers |
| The seal comes down (`stamp`, or the 3D one) | A result is there | 460 ms |
| The film: the thread fills, the note splits | You scroll through "How Asli checks a tip" | As fast as you scroll |
| A surface leans toward the pointer (`.tilt`) | You point at an example | 80 ms in, 300 ms back |
| A notice slides in (`slip`) | It has something new to say | 260 ms |
| Page change (`leave`, `arrive`) | You follow a link inside the site | 140 ms, 280 ms |
| Questions, evidence and the menu open | You open them | 240 to 320 ms |

- Every hover effect has the same effect for a tap or the keyboard, or carries no information.
- **Less motion** (the system setting, or the switch in the footer): no smooth scrolling, no three.js download, no film.
  "How Asli checks a tip" is then a plain list. The CSS decides that alone, before any script, so the page has its
  final height from the start. The film also needs a screen at least 560px high.
- Smooth wheel scrolling (Lenis) runs only with a mouse or trackpad.

## 8. Speed and stillness

- Pages are finished HTML with the CSS inside (`scripts/prerender.mjs`). `src/boot.ts` lets the browser draw them
  first and starts the app right after. A button pressed before the app is ready is remembered and done once.
- **Nothing may be placed relative to something that arrives later.** On a weak connection the browser shows half a page.
  So no centring by the height of the content, no `flex: 1` that pushes a neighbour, and a thing whose lines would
  shuffle stays hidden until it is complete. `tests/layout.spec.ts` sends every page in small pieces and allows no jump at all.
- All CSS is imported in `src/boot.ts`. The build stops if a second stylesheet appears.
- Files in `/assets/` have a hash in their name and are kept for a year. A missing one is never kept
  (`asli-cf-worker/handler.js`, `asli-backend/app/web.py`).

## 9. States

All of these are designed and tested: empty, checking, still checking after a few seconds, result, nothing to check in
the message, server error with a reference number, too many checks with the time to wait, no connection, screenshots
switched off, wrong file, clipboard blocked, saved check not found or expired, a question before deleting on the Saved page, page code didn't
arrive.

- **A result is never shown before the server has answered,** and a check can't be sent twice.
- Showing something before the server confirms it is allowed only where it can't mislead. Deleting a saved check
  waits for the server.
- An error says what happened, what it means for the person, and what to do.

## 10. Accessibility floor (WCAG 2.2 AA)

Text contrast at least 4.5:1, focus ring 3px with 3px distance, everything works by keyboard, a skip link, a result is
announced and gets the focus, targets at least 48px, usable from 320px wide and at 200% zoom, errors tied to their
field, `lang` follows the language switch, high-contrast mode and print have their own styles.

## 11. Words

- The three results are exactly "Records match", "Warning sign" and "Can't confirm".
- Under every "Records match": "Records match is not a safety guarantee."
- `limits`, `not_checked`, `data_notice` and `disclaimer` come from the server and are never shortened. In Hindi they
  are translated, with the English original under "Evidence and limits".
- Every page ends with "Early prototype, not refined. Not legal or investment advice."
- English in `src/i18n.ts` and `src/views/landingCopy.ts`, Hindi next to it. The server's sentences are translated in
  `src/api/hindi.ts`. `npm run check:i18n` fails when one is missing.

## 12. Removed AI tells

No arrows on buttons, no dots between words, no labels above headings, no numbered section labels, no pulsing dots, no
glows as decoration, no gradient text, no italic or coloured word in a headline, no sparkles, no coloured left borders,
no rows of three icon cards, not everything in a card, no made-up numbers, no sections fading in on scroll, no
two-word sentences, no "real" or "quiet" as selling words.
