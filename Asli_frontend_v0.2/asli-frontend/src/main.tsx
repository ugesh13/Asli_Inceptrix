import { startTransition } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import { cleanPath } from "./env";
import { readStoredLang } from "./i18n";
import { routeOf } from "./site";

document.documentElement.lang = readStoredLang();
const root = document.getElementById("root")!;
const here = routeOf(cleanPath(location.pathname));
// data-path is the page this HTML was made for. If the server sent another one, draw it from scratch.
// As a transition, React works in short slices, so a tap or a keystroke is never held up by it.
if (root.dataset.path === here) startTransition(() => { hydrateRoot(root, <App ssrPath={here} />); });
else { root.textContent = ""; createRoot(root).render(<App ssrPath={here} />); }
