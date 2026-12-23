# Asli frontend kit v2 (3D + glass). Writing only: nothing is built yet

| File | Put it in | What it is |
|---|---|---|
| `ASLI_3D_FRONTEND_PROMPT.md` | paste into Claude Code | **Use this one.** Full build prompt: goal, stack, tokens, asset-free 3D scene, exact layout at 1440x900 and phone, motion M1-M9, reduced motion, performance tiers, every state, build order with skills, done-when tests, risks and cut order |
| `PRODUCT.md` | `asli-frontend/` root | Who, when, voice, banned claims, why the 3D must never slow the task |
| `DESIGN.md` | `asli-frontend/` root | Locked tokens (v2: glass recipe, one light, motion rules). Source of truth |
| `SKILLS_SETUP.md` | `asli-frontend/` root | Each skill: use or skip, install command from its own README; plus three.js and Lenis |
| `src/api/types.ts` | `asli-frontend/src/api/` | TypeScript contract matching the backend v0.1 exactly (unchanged) |
| `src/scene/config.ts` | `asli-frontend/src/scene/` | Every 3D, motion and tier number in one file (type-checked with tsc 7.1.2 strict) |
| `v1/ASLI_FRONTEND_PROMPT.md` | (archive) | The old flat prompt, kept for reference only |
