import { createRoot, hydrateRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/v4.css";
import { App } from "./App";
import { readStoredLang } from "./i18n";

const root = document.getElementById("root")!;
document.documentElement.lang = readStoredLang();
const built = root.dataset.path; // the route this HTML was made for ("*" = the not-found page)
const here = location.pathname.replace(/(.)\/$/, "$1");
if (built && (built === here || (built === "*" && !["/", "/saved", "/privacy"].includes(here)))) hydrateRoot(root, <App ssrPath={built} />);
else { root.textContent = ""; createRoot(root).render(<App ssrPath={here} />); }
