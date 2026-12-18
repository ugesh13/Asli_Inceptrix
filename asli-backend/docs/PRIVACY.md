# Privacy and legal (draft, backend only)

**Not legal advice. Have a qualified lawyer review before public launch.** The DPDP Act 2023 and DPDP
Rules 2025 apply to digital personal data; per the legal kit you shared, most duties apply from
13 May 2027, and CERT-In directions apply now.

## What the backend actually processes
| Data | Why | Kept? |
|---|---|---|
| Pasted text / screenshot | To extract and check claims | No. Processed in memory, never written to disk or logs |
| Phone, e-mail, UPI ID, links found in the tip (usually the *sender's*, not the user's) | To compare with the register | No (removed even from consented storage) |
| Verdict + reg nos + share symbols | Only if the user ticks consent | Yes, 30 days, then auto-deleted |
| IP address | Rate limiting (in memory, ~1 min) and logs | Logs keep a salted hash only |
| Screenshots sent to Anthropic (only if vision is on) | Reading the image | Subject to Anthropic's API terms; disclose as a processor |

## Draft privacy note (to show in the app)
> **What Asli does with your message.** We read the tip you paste or upload to find claims we can check:
> registration numbers, adviser names, share names and contact details. We check them against copies of
> public SEBI and NSE lists. We do not keep your message or screenshot after the check. If screenshot
> reading is on, the image is sent to our AI provider (Anthropic) only to read the text; it does not decide
> the result. We store nothing unless you tick "Save this check"; then we keep only the result and the
> public identifiers (no phone numbers, e-mails or payment IDs) for 30 days. You get a private code to view
> or delete it at any time. We don't use your data for advertising, sell it, or use it to train AI models.
> Contact / grievances: [name, e-mail, response time to be added by the team].
> "Records match" is not a safety guarantee and this is not investment or legal advice.

## Your legal checklist: applied vs skipped
| Item | Status |
|---|---|
| Privacy policy | Draft above |
| Terms of service | Needed with the frontend; not written (no public launch yet) |
| Data retention limits | Done: 30 days, hourly purge |
| Data access and deletion requests | Done: GET/DELETE `/v1/checks/{id}` with token |
| Stop collecting unnecessary data | Done: minimisation table above |
| Prevent AI training on user data | No training here. Confirm the AI provider's API terms before launch |
| Label AI-generated content | Response says `extracted_by` and that rules decide |
| Remove unsupported claims / fake reviews / false SOC 2 | No such claims; no accuracy numbers; "early prototype" label |
| Audit third-party SDKs / trackers | Backend has none except the optional Anthropic SDK |
| Sub-processors list | One: Anthropic (only if vision is on). Publish it with the frontend |
| Business contact details / grievance officer | To be added by the team before launch |
| Realistic uptime | None promised (prototype) |
| Consent checkbox + record acceptance | Consent is per check (`store_with_consent`, default false). Recording ToS acceptance needs accounts; N/A |
| Children's data | Not collected deliberately; add "18+" or a parent flow in the frontend before launch |
| Open-source licences | Runtime deps checked 18 Dec: MIT, BSD, Apache-2.0, MIT-CMU (Pillow), PSF; one MPL-2.0 (certifi, fine to use unmodified). Re-check when adding any |
| DPA with processors | Needed with Anthropic before launch if vision is on |
| Skipped: cookie banner, blocking trackers | No cookies or trackers in the backend; revisit for the frontend |
| Skipped: marketing unsubscribe, separate marketing consent | No marketing e-mail exists |
| Skipped: refund policy, subscriptions, auto-renewals, hidden fees | Nothing is sold |
| Skipped: colour contrast, alt text, keyboard nav, dark patterns, countdown timers, logos | Frontend items; listed in FRONTEND_NEXT.md |
| Skipped: DMCA registration | Not an Indian requirement for this app; no user-generated content is published |
| CERT-In (incidents within 6 h, logs, clock sync) | Applies now if deployed: keep logs, sync clocks, have an incident contact |
