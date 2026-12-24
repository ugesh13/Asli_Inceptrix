# Website: built, and what is left

The website exists: `Asli_frontend_v0.2/asli-frontend/`. Its README says how to run it, DESIGN.md there explains the
look, PRODUCT.md the audience and the tone. This page keeps the list it was built from.

## The must-haves

| Must-have | Status |
| --- | --- |
| Show every value from the API as text, never as HTML | Done |
| Show `data_notice` while sample data is used, and the date of each list | Done |
| No percentages, no fake urgency, no dark patterns | Done |
| "Save this check" unticked by default; the code shown once, with copy and delete | Done. "Remember on this device" is a separate choice |
| Contrast, icons and words with every colour, alternative texts, keyboard, visible focus | Done, tested with axe on every page in English and Hindi. Not yet tried by someone who uses a screen reader every day |
| Privacy page, 18+ notice, names of the companies involved | Done (`/privacy`): Cloudflare, and Anthropic when screenshots are on. A lawyer still has to read it |
| Grievance contact | **Open.** Only the team can name one. Put it in `GRIEVANCE_CONTACT` in `src/config.ts` and the page shows it |
| Terms of use | **Open.** Not written, needs a lawyer |
| The site's address in `ASLI_CORS_ALLOW_ORIGINS` | Not needed: the website and the API share one address |

## What could come next

- Screenshots on the public site: needs an API key as a Worker secret, and the reading code in the Worker.
- Hindi: a native speaker should read all texts, and names written in Hindi letters should be found.
- A real SEBI register (DATA_SOURCES.md).

## Skills and references you shared

Kept as you sent them. Read each one before installing it: skills are code and instructions from other people.

- <https://github.com/nextlevelbuilder/ui-ux-pro-max-skill>
- <https://github.com/pbakaus/impeccable>
- <https://github.com/google/elephant-goldfish-model>
- <https://github.com/emilkowalski/skills>
- <https://github.com/Leonxlnx/taste-skill>
- <https://github.com/affaan-m/ECC>
- <https://github.com/cathrynlavery/diagram-design>
- <https://claudemarketplaces.com/skills/anthropics/skills/frontend-design>
- <https://claudemarketplaces.com/skills/addyosmani/agent-skills/frontend-ui-engineering>
- <https://claudemarketplaces.com/skills/leonxlnx/taste-skill/design-taste-frontend>
- <https://claudemarketplaces.com/skills/nexu-io/open-design/dashboard> (Asli is not a dashboard; probably skip)
- <https://claudemarketplaces.com/skills/grafana/skills/dashboarding> (same)
