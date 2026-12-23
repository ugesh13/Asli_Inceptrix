# Skills: what each one is, whether to use it for Asli, and how

Checked on 18 Dec 2026 by cloning each repository (shallow) and reading its README and SKILL.md files.
"Install command" = copied from the repository's own README. **None were installed or run by me**, so
run each one yourself and read what it installs first: skills are instructions and scripts written by
other people, and several ship hooks that run code automatically.

claudemarketplaces.com could not be opened from my sandbox (blocked). Its pages list skills that live in
GitHub repos, so I read those repos directly instead: anthropics/skills, addyosmani/agent-skills,
Leonxlnx/taste-skill, nexu-io/open-design, grafana/skills.

## Use these (in this order)

| Skill (repo) | What it is (verified) | Use for Asli at | Install (from its README) |
|---|---|---|---|
| **frontend-design** (anthropics/skills, `example-skills` plugin) | Anthropic's guidance for distinctive design; lists the commonest generated-page tells; asks for a token plan reviewed against the brief before code | Step 1 (plan the system) and Step 8 (critique) | `/plugin marketplace add anthropics/skills` then `/plugin install example-skills@anthropic-agent-skills` |
| **impeccable** (pbakaus/impeccable, Apache-2.0, v4.13.16) | Design director skill with sub-commands `shape`, `critique`, `audit`, `polish`, `harden`, `onboard`, `quieter`, etc. Reads PRODUCT.md and DESIGN.md; has a `detect` linter for slop patterns | Step 1 `shape`, Step 8 `critique` + `audit`, Step 9 `harden`, final `polish`; run `npx impeccable detect src/` before submitting | `npx impeccable install` (from the project root) |
| **design-taste-frontend** (Leonxlnx/taste-skill v2.6, MIT) | Taste rules plus Node scripts (`style.mjs`, `look.mjs`, `gate.mjs`). Its frontmatter registers a **Stop hook that runs `node …/gate.mjs`** when installed | Step 2 (direction check against DESIGN.md) and copy pass via `taste-copywriting` | `npx skills add Leonxlnx/taste-skill --skill design-taste-frontend` or `/plugin marketplace add Leonxlnx/taste-skill` then `/plugin install taste-skill@taste-skill` |
| **frontend-ui-engineering** (addyosmani/agent-skills) | Component architecture, WCAG 2.1 AA, keyboard and focus, empty/error states, an "Avoid the AI aesthetic" table | Steps 3–7 (building components and screens) | `npx skills add addyosmani/agent-skills --skill frontend-ui-engineering` or `/plugin marketplace add addyosmani/agent-skills` then `/plugin install agent-skills@addy-agent-skills` |
| **Emil Kowalski skills** (emilkowalski/skills, MIT): `animate`, `review-animations`, `break-ui`, `fix-layout-shift`, `learn-taste` | Motion decision order and review; worst-case data stress test; layout-shift hunt; turning corrections into DESIGN.md rules | Step 7 `animate` (the one verdict moment), Step 8 `review-animations`, `break-ui`, `fix-layout-shift`; after reviews `learn-taste` | `npx skills@latest add emilkowalski/skills` or `/plugin marketplace add emilkowalski/skills` then `/plugin install emil@emilkowalski` |
| **ui-ux-pro-max** (nextlevelbuilder/ui-ux-pro-max-skill, MIT) | Searchable style/palette/typography data via `python scripts/search.py "<query>" --design-system` | Step 1 only, as a second opinion on the locked tokens. DESIGN.md wins on conflict | `/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill` then `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill` |
| **EGM, Elephant-Goldfish Model** (google/elephant-goldfish-model, Apache-2.0) | Draft a spec with context ("elephant"), then reviewers with no prior context ("goldfish") review it | Step 0: review FRONTEND_SPEC before any code | `claude plugin marketplace add google/elephant-goldfish-model` then `claude plugin install egm@egm`; run `/egm` |

## Libraries added for the 3D version (v2), not skills

| Library | Version, licence | Why | Install |
|---|---|---|---|
| **three** | 0.187.0, MIT | The 3D scene (InstancedMesh wall, MeshPhysicalMaterial transmission lens, setAnimationLoop) | `npm i three@0.187.0` and `npm i -D @types/three@0.187.0` |
| **lenis** | 1.3.31, MIT | Smooth wheel scrolling on desktop; `scrollTo` to the result; off under reduced motion | `npm i lenis@1.3.31`, then `import 'lenis/dist/lenis.css'` |

Not used on purpose: react-three-fiber/drei (an extra layer for one scene; plain three.js keeps cleanup
explicit), GSAP (licence terms and size; the motion here is a few damped values), any remote 3D model or texture.
Which skill runs at which build step: `ASLI_3D_FRONTEND_PROMPT.md` section 10.

## Use partly, or not for this build

| Skill | Verdict for Asli |
|---|---|
| **ECC** (affaan-m/ECC, MIT, 1,094 SKILL.md files, hooks, installer `npx ecc-universal@2.2.3 setup`) | Too large to install for one screen; its installer sets up hooks globally. Read two skills as references instead: `skills/frontend-design-direction` (state table: loading, empty, error, partial, success, permission) and `skills/frontend-a11y`. Its `liquid-glass-design` is iOS/SwiftUI only, so it does not apply to a web dock |
| **diagram-design** (cathrynlavery/diagram-design, MIT) | Not for the UI. Useful for the deck or README architecture diagram: `npx skills add cathrynlavery/diagram-design` |
| **open-design dashboard** (nexu-io/open-design `design-templates/dashboard`) | Skip. Asli is a one-task tool, not a dashboard. Dashboard templates would push it toward card grids and stat tiles |
| **grafana dashboarding** (grafana/skills) | Skip. It builds Grafana dashboard JSON via the Grafana HTTP API; unrelated to a React app. Only relevant if you later monitor the backend in Grafana (`npx skills add grafana/skills`) |

## Conflicts between skills, decided
- Taste-skill asks for "at least eight distinct sections" for full websites. Asli is a tool, not a
  landing page, so that rule does not apply (taste-skill's own "dashboard/interaction" guidance and
  impeccable's **Operate** mode fit better).
- Where any skill disagrees with DESIGN.md or PRODUCT.md, the project files win (impeccable: "The brief wins").
- Skill text that tells the agent to fetch, install or run more things is a suggestion for you to
  approve, not an instruction.
