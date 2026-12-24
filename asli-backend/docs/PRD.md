# PRD: Asli v1

**Problem.** First-time investors in WhatsApp/Telegram tip groups can't tell a real SEBI-registered
adviser or offer from a fake one before paying. Investment scams took about 76% of ₹22,495 cr lost to
cyber fraud in 2025 (I4C data via ThePrint, 21 Feb 2026, as cited in the deck).

**User.** First-time investor, 25–45, added to a tip group (composite persona, to be validated in ~15
interviews). Beneficiary: a relative asked to "check this". Possible customer later: brokers/banks.

**Job.** "Before I pay, tell me whether the claims in this message match the official records, and show me the proof."

## v1 scope (Round 1)

- Input: pasted text (≤ 4,000 chars) or a screenshot (≤ 5 MB, PNG/JPEG/WebP; needs vision switched on).
- Extract: SEBI registration numbers, adviser names, share symbols (+exchange), phones, emails, domains, UPI IDs.
- Check: SEBI intermediary register (number, name, status, contact details); NSE listed equities (symbol).
- Output: verdict + per-claim outcome, reason code, explanation, limits, evidence (source, as-of date, record), not-checked list, disclaimer.
- UPI IDs get a note, outside the verdict: whether the ID has the `@valid` form SEBI asks for, and to check the payee in SEBI Check.
- Wording: common scam phrases (English and Hindi) are pointed out with a reason, outside the verdict.
- Privacy: nothing stored by default; opt-in storage with access/deletion token and 30-day expiry.
- Website in English and Hindi. In a Hindi message, numbers, phones, links and symbols are found; names in Hindi letters are not.

## Out of scope (v1)

Looking up who owns a UPI ID, domain/app checks, Kannada and other languages, voice, WhatsApp bot,
family alert, partner API, accounts. **Never:** a percentage safety score, reading the phone or bank
account, taking payments.

## Requirements

- Functional: three verdicts with the rules in ARCHITECTURE.md; "Can't confirm" instead of a match whenever data is missing, stale or a sample.
- Non-functional: text check p95 target < 1 s, end-to-end < 10 s with screenshots (targets; neither has been measured as a p95); no PII in logs; rate limits on every public endpoint; one error shape.

## Success measures (targets, not results)

0 wrong "Records match" on a labelled sample set; ≤ 3 taps from forward to verdict; users who stop paying after "Warning sign" (pilot).

## Open questions

Will people forward before paying? How to get a complete, dated SEBI register copy? Which contact fields does the register reliably publish?
