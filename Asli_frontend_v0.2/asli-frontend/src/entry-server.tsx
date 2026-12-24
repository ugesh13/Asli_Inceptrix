import { renderToString } from "react-dom/server";
import { App } from "./App";

// What scripts/prerender.mjs needs to turn the app into finished HTML pages.
export const render = (path: string) => renderToString(<App ssrPath={path} />);
export { PAGES } from "./site";
export { SITE_URL } from "./config";
