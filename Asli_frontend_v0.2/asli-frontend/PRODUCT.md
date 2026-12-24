# PRODUCT.md: Asli

**One line.** Paste or upload an investment tip; Asli checks its claims against copies of official
SEBI and NSE lists and says, claim by claim, what matched, what contradicts the records, and what it
could not check.

**Who.** A first-time investor in India (25–45) who was added to a WhatsApp or Telegram tip group,
on a mid-range Android phone, often on mobile data, reading English as a second language. Often the
person checking is a relative who was forwarded the tip with "is this real?".

**The moment of use.** Seconds before paying. The person is excited or anxious and has been told to
hurry. The interface must slow them down without lecturing them.

**Surface mode (impeccable terms): Operate.** The visitor completes one task: paste, check, read the answer, do
the next step. The page around the form explains what is checked and shows the common warning signs, for people
who arrive without a tip in hand. It is not a dashboard.

**The look: "Hold it up to the light".** The team wants the page to feel premium and memorable. A tip is checked
the way you check a banknote: held up to the light, then under UV. A sheet of glass with a sample tip printed on
it shows that in 3D while you scroll. It serves the product only if it never slows the task: the text box works
before the 3D has loaded, phones get a lighter scene or a still picture, and people who asked for less motion get
a still page. "User friendly, not AI friendly": a relative on a cheap Android phone must be able to use it
without reading instructions. How it looks and why: `DESIGN.md`.

**What the product is NOT.** Not a safety score, not a guarantee, not legal or investment advice, not
a fraud verdict. A warning is a reason to stop and check. "Records match" is never "safe".

**Status.** Early prototype, not refined, built for Inceptrix 3.0 Round 1, to be upgraded at the
finals (19–20 Feb 2027). The share list is a dated copy of NSE's own file. The SEBI register is a small made-up
SAMPLE, because SEBI publishes no single file, so a registration number can't lead to "Records match" yet.
The site is in English and Hindi. In a Hindi message it finds numbers, phone numbers, links and share symbols, but it
can't read a name written in Devanagari yet. Reading screenshots is switched off.

**Voice.** Plain, calm, specific, short sentences (but not two-word fragments). Say what was checked,
against which list, as of which date. Never hype, never shame the user, never use fear.

**Banned claims.** Accuracy percentages, user counts, "trusted by", testimonials, "AI-powered"
badges, "100% safe", sales countdowns (the server's 429 retry timer is allowed), "real" as a selling word. There is no data to support any of them.

**Grievance / contact.** To be filled by the team before any public launch (`GRIEVANCE_CONTACT` in `src/config.ts`;
while it is empty, the Privacy page has no contact section).
