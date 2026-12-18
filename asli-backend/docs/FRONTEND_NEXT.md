# Frontend: next step (not built yet)

The backend is ready for a single-screen web app (PWA): paste or upload → verdict card → per-claim
evidence → "what we did not check" → limits and disclaimer. Call `POST /v1/check` or `/v1/check/image`.

## Must-haves when building it
- Render every API string as text, never as HTML (names come from scam messages).
- Show `data_notice` prominently while sample data is used. Show each result's `dataset_as_of`.
- No percentage scores, no fake urgency, no dark patterns; "Reject" as easy as "Accept".
- Consent checkbox for "Save this check", unticked by default; show the access token once with a copy button and a delete button.
- Accessibility: colour contrast (verdict colours plus icons and words, never colour alone), alt text, keyboard navigation, focus states.
- Privacy note, terms, grievance contact, 18+ notice, sub-processor list (Anthropic if vision is on).
- Add the production origin to `ASLI_CORS_ALLOW_ORIGINS`.

## Skills and references you shared (to use for the frontend later; not reviewed or installed yet)
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/pbakaus/impeccable
- https://github.com/google/elephant-goldfish-model
- https://github.com/emilkowalski/skills
- https://github.com/Leonxlnx/taste-skill
- https://github.com/affaan-m/ECC
- https://github.com/cathrynlavery/diagram-design
- https://claudemarketplaces.com/skills/anthropics/skills/frontend-design
- https://claudemarketplaces.com/skills/addyosmani/agent-skills/frontend-ui-engineering
- https://claudemarketplaces.com/skills/leonxlnx/taste-skill/design-taste-frontend
- https://claudemarketplaces.com/skills/nexu-io/open-design/dashboard (Asli is not a dashboard; probably skip)
- https://claudemarketplaces.com/skills/grafana/skills/dashboarding (same)

Third-party skills are code and instructions from other people: read each before installing it.

## Design direction notes from your message (filtered for Asli)
Map every screen first (there are about four: input, checking, verdict, saved check), lock the design
system before screen one, build one screen at a time, and use the API's data shape as the contract.
Avoid the "AI tells" you listed (pulsing dots, sparkle icons, glows, cards everywhere, made-up stats).
For a trust product, the "basic but not basic" calm, high-contrast style fits better than a
marquee or wardrobe hero; the verdict card *is* the hero.
