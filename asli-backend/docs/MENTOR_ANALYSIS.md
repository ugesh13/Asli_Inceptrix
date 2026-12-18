# Asli: hackathon-mentor analysis of the problem statement

*Written 18 Dec 2026 for Inceptrix 3.0 Round 1. Numbers come only from the sources cited in the
Round 1 deck (I re-used them; I did not re-verify them today). Anything without a source is marked
HYPOTHESIS. Inceptrix has not published a rubric or weights (see project notes); the published values
are "a meaningful problem, an original idea, courage to build", with jury, technical screening,
feasibility scoring and double-blind review.*

**Problem statement (ours, open innovation):** first-time investors added to WhatsApp/Telegram tip
groups cannot tell a real SEBI-registered adviser, or a real offer, from a fake one before they pay.

---

## 1. Problem deconstruction and quantified pain point (5 Whys)

**Quantified pain (sourced, via the deck):** MHA/I4C data reported by ThePrint (21 Feb 2026): ₹22,495 cr
lost to cyber fraud in India in 2025, 28.15 lakh complaints (22.68 lakh in 2024), and 76% of the money
lost went to fake investment and trading schemes, which is about ₹17,000 cr (our arithmetic).

**What we do NOT know (HYPOTHESIS):** how many of those victims *had a tip with a checkable claim in it*
(a registration number, a share, an adviser name) before paying. That share is the real size of Asli's
problem, and it is unmeasured. Do not present ₹17,000 cr as Asli's addressable loss.

**5 Whys**
1. *Why do people lose money?* They pay a "SEBI-registered adviser" or a fake trading app that is not what it claims.
2. *Why don't they catch it?* The claims look official (real-looking registration numbers, real share names) and the group feels social and trusted.
3. *Why don't they verify?* The checks sit on separate official sites (SEBI register, NSE list, SEBI Check for UPI), in English, and the user must know each exists.
4. *Why doesn't checking one thing help?* Scammers copy a real adviser's registration number and pair it with their own phone, link and payee, so any single check passes.
5. *Root cause:* no tool checks **the claims inside the message together** against official records and shows the evidence in one step, before payment.

**Mentor verdict:** the root cause is real and specific, which is the strongest part of the entry. The
weak link is Why #3: you are assuming people *want* to check. Your own deck names that as the riskiest bet.

## 2. Competitive breakdown and the white-space gap

| Existing tool (as cited in the deck) | Guards | Misses |
|---|---|---|
| WhatsApp scam alerts (Meta, Dec 2026) | Messages from unknown senders, if turned on | Known senders; no lookup of investment claims |
| SEBI Check + @valid UPI (SEBI, 1 Oct 2025) | Whether a bank account / @valid UPI ID belongs to a registered intermediary | Doesn't read tips, apps or sites; user must know it exists |
| Google Play verified badge (Mar 2026) | SEBI-registered intermediaries' apps on Play | Apps/links outside Play; non-app scams |
| Google call scam detection (Nov 2025) | Calls on Pixel 9+ | Forwarded tips; most Indian phones |
| SEBI's own register search | One name or number at a time | Everything else; no cross-check of claims |

**White space:** cross-checking *several* claims from *one* forwarded message against official lists,
showing which claim matched and which didn't, with the record as evidence.

**Brutal part:** this gap is thin and easy for an incumbent to close. SEBI or a broker app could add a
"paste a tip" box on top of data they already own. Your defensibility is speed and the evidence-first
format, not data access. Also, you have not shown (and I could not verify) that no Indian startup or
broker already offers this; search before the finals.

## 3. Novelty edge and the anti-wrapper mechanism

Judges now discount "LLM + prompt" projects. Asli's anti-wrapper mechanism, implemented in this backend:

1. **Rules decide, the model only reads.** The verdict engine (`app/verdict.py`) is deterministic code.
   The optional Claude call (`app/vision.py`) can only return a fixed JSON shape, and every field is
   re-validated with the same regexes as the text path. A screenshot saying "VERDICT: RECORDS MATCH" has
   nowhere to go (tested: `test_image_flow_with_stubbed_reader`, `test_prompt_injection_text_cannot_set_verdict`).
2. **Evidence per claim, not a score.** Each result cites the dataset, its as-of date and the record.
3. **Honest failure modes.** Missing or stale data gives "Can't confirm", never "Records match"; sample
   data is refused in production; "not found" becomes a warning only against a complete, fresh, real list.
4. **The copied-number attack is handled.** A real number with a different name, or with a phone,
   e-mail or website that differs from the register entry, is flagged.

That is a defensible "why this is not a wrapper" answer. The weakness: the novelty is in combination and
discipline, not in a new technique. Say that plainly rather than oversell it.

## 4. Hackathon feasibility: the 90-second hero flow vs what to mock

**Hero flow (must be real, ~90 s):**
1. (0–15 s) The trap: one realistic tip with a copied registration number, a real-looking share and a
   phone number.
2. (15–45 s) Paste or upload it. Asli returns a **Warning sign**: number belongs to a different
   adviser / contact details differ from the register, share is listed (and why that doesn't make it safe).
3. (45–70 s) Show the evidence: the register record, the dataset date, the "not checked" list (UPI, link).
4. (70–90 s) Show a clean tip giving **Records match** with its limits, and a tip with nothing checkable
   giving **Can't confirm**. Three verdicts in 90 seconds proves it is rules, not vibes.

**Real in this prototype:** text extraction, SEBI/NSE lookups against loaded lists, the verdict rules,
evidence, rate limits, security, consented storage and deletion.

**Mock or label honestly:** the dataset (sample until the real lists are loaded); screenshot reading if
no API key is set; anything in "Build later" (payee, domain/app checks, scam-step matcher, languages,
WhatsApp bot, family alert). Never show a mocked result as live.

**Biggest feasibility risk:** the SEBI register is a paginated web page, not a clean download. Getting a
complete, dated copy is the hardest data task. Start it first.

## 5. Frictionless tech stack and latency mitigations

| Layer | Choice | Why |
|---|---|---|
| API | Python 3.12+, FastAPI, Uvicorn | Team-readable, typed validation, auto docs in dev |
| Data | SQLite (WAL), parameterised SQL, indexed lookups | Zero ops; lists are small; atomic dataset swap |
| Extraction | Regex for text; optional Claude (`claude-opus-5-5`) for screenshots | Text path needs no network or key |
| Rate limits | In-process sliding window | Single instance; swap for Redis if you scale out |
| Frontend (later) | React PWA | See FRONTEND_NEXT.md |

**Latency:** lookups are local indexed queries (milliseconds in our test run; not load-tested). The only
slow step is the screenshot call (seconds, unmeasured here because no API key was used). Mitigations:
text path first in the demo; screenshots re-encoded and capped at 2000 px; `effort: low`; 30 s timeout
with a "paste the text instead" fallback; never block the verdict on the network: lists are synced
offline, not fetched per request. The deck's target is "under 10 s"; measure it before claiming it.

## 6. 3-minute pitch outline and 3 tough judge Q&As

**Outline**
- 0:00–0:25 The trap: the 7-step pattern; victims pay twice (investment, then "withdrawal tax").
- 0:25–0:45 The size: ₹22,495 cr (2025), 76% to fake investment schemes (I4C via ThePrint).
- 0:45–1:10 The gap: each tool guards one door; nothing checks the tip's claims together.
- 1:10–2:10 Live hero flow (section 4).
- 2:10–2:35 Why it's not a wrapper: rules decide, evidence per claim, honest "Can't confirm".
- 2:35–3:00 What's next and the ask: real lists synced nightly, payee and link checks, a 15-person
  interview test of "will people forward before paying".

**Q1. "Scammers copy real registration numbers. Doesn't 'Records match' make the scam more convincing?"**
That is the worst case and we designed for it: a number with a mismatched name or contact details is a
warning, every match carries "this is not a safety guarantee", and the not-checked list tells the user
what we didn't verify. We'd rather say "Can't confirm" than give false comfort. Honest gap: if the
scammer copies the number *and* uses no contact details, v1 shows a match. That's why payee checks come next.

**Q2. "Why would anyone check before paying? Victims are already convinced."**
We don't know yet; it's our riskiest assumption and we test it first (about 15 interviews, then
prototype trials, target 3 taps or fewer). The habit we'd build is a family one: the person who forwards
is often a relative asked to "check this".

**Q3. "SEBI or a broker could build this in a month. What's your moat?"**
Today, none worth claiming. Our edge is the evidence-first format and the claim-by-claim rules, and a
partner model: brokers and banks have a direct incentive to cut fraud losses. If SEBI builds it, the
problem gets solved, which is the point; we'd rather be the team that shipped it first.

---

## Anti-yes-man check (per your standing preference)

**3 most likely reasons this fails, ranked**
1. **People don't check.** Victims trust the group; a verification step before payment may never become a habit. Nothing in the backend fixes this.
2. **Data access.** No clean SEBI download; a stale or partial register makes most answers "Can't confirm", which feels useless in a demo and in real use.
3. **False comfort.** v1 checks two things. A tip with a copied number, a real share and no contact details gets "Records match" while the UPI payee (the actual theft) is unchecked.

**Score: 6/10.** The problem is large, sourced and specific, and the rules-over-AI design is genuinely
defensible. It loses points because the core behaviour (people forwarding tips before paying) is
untested, v1 misses the payee, which is where the money goes, and incumbents can copy it.

**Best existing alternative:** SEBI's own tools (the intermediary register plus SEBI Check for @valid UPI).
People might pick them because they are official, free, and checking the payee covers the moment the
money moves, which v1 does not.

**The hard question you're probably avoiding:** if your 15 interviews show that people don't forward
tips before paying, what is Asli then: a tool for relatives, for brokers, or not worth building?

**The one genuinely strong thing:** "Can't confirm" as a first-class answer. Refusing to say "safe" when
the data can't support it is rare, testable, and exactly what a judge probing for AI hype wants to see.
