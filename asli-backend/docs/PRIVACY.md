# Privacy and legal

**Not legal advice. Have a qualified lawyer review this before a public launch.** The DPDP Act 2023 and DPDP Rules 2025
apply to digital personal data; per the legal kit you shared, most duties apply from 13 May 2027, and CERT-In directions
apply now.

What people read is the page `/privacy` on the website, in English and Hindi. Its text is in `src/i18n.ts` there. If
anything below changes, change that page too.

## What is really processed

| Data | Why | Kept? |
| --- | --- | --- |
| Pasted text or a screenshot | To find and check claims | No. Handled in memory, never written to disk or a log |
| Phone, email, UPI ID and links in the tip (usually the *sender's*) | To compare with the register | No, not even in a saved check |
| Result, registration numbers, names, share symbols | Only if the person ticks "Save this check" | 30 days, then deleted automatically |
| IP address | Rate limiting, about a minute | This backend logs only a salted hash. The Worker logs none |
| Screenshot sent to Anthropic, only if that is switched on | To read the text in it | Not by us. Anthropic's API terms apply |
| Technical records on Cloudflare: time, page, status, browser type, rough location | To find faults | Up to 7 days |

On the person's device: the language and motion choice, and the ID and code of a saved check only after "Remember on
this device". No cookies, no analytics, no scripts from other companies.

## Your legal checklist: applied or skipped

| Item | Status |
| --- | --- |
| Privacy policy | Done as a plain-language page, needs a lawyer |
| Terms of service | **Not written.** Needs a lawyer before a public launch |
| Contact details, grievance officer | **Open.** The team has to name one: `GRIEVANCE_CONTACT` in the website's `src/config.ts` |
| Data retention limits | Done: 30 days; expired checks are deleted every hour here, every day on Cloudflare, and can't be opened in between |
| Data access and deletion requests | Done: GET and DELETE `/v1/checks/{id}`, and the page `/saved` |
| Stop collecting unnecessary data | Done: the table above |
| Prevent AI training on user data | No training here. Confirm the AI provider's API terms before launch |
| Label AI-generated content | The answer says `extracted_by`, and the page says that rules decide |
| Remove unsupported claims, fake reviews, false SOC 2 | None are made; no accuracy numbers; "early prototype" on every page |
| Third-party SDKs and trackers | None in the browser. This backend: only the optional Anthropic SDK |
| Sub-processors list | On the Privacy page: Cloudflare, and Anthropic when screenshots are on |
| Realistic uptime | None promised |
| Consent checkbox, recording acceptance | Consent is per check, unticked by default. Recording that someone accepted terms needs accounts: not applicable |
| Children's data | Not collected deliberately. The Privacy page says Asli is for adults (18+), and to use it with a parent or guardian otherwise |
| Open-source licences | Python packages checked on 18 Dec: MIT, BSD, Apache-2.0, MIT-CMU (Pillow), PSF, one MPL-2.0 (certifi, fine unmodified). The font, Anek Latin, is under the SIL Open Font License. Check again when adding any |
| Contracts with processors (DPA) | Needed with Anthropic before launch if screenshots are on; check Cloudflare's |
| Colour contrast, alternative texts, keyboard, no dark patterns | Done, tested (TESTING.md) |
| Skipped: cookie banner | There are no cookies or trackers |
| Skipped: marketing emails and their consent | There are none |
| Skipped: refund policy, subscriptions, hidden fees | Nothing is sold |
| Skipped: DMCA registration | Not an Indian requirement for this app; nothing people write is published |
| CERT-In (report incidents within 6 hours, logs, clock sync) | Applies now that the site is public: name an incident contact, and decide whether 7 days of technical records are enough |
