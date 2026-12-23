// Runs after `vite build`. Turns the empty shell into finished pages (/, /saved, /privacy, 404), with
// the CSS inline and the font preloaded, so the first paint needs one request instead of three.
import { readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { render } = await import(pathToFileURL(resolve(".ssr/entry-server.js")).href);
let shell = readFileSync("dist/index.html", "utf8");
const link = shell.match(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/);
if (!link) throw new Error("stylesheet link not found in dist/index.html");
const css = readFileSync(`dist/${link[1]}`, "utf8");
const font = readdirSync("dist/assets").find((f) => /^anek-latin.*\.woff2$/.test(f));
shell = shell.replace(link[0], () => `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin><style>${css}</style>`);

const TITLES = { "/saved": "Saved check | Asli", "/privacy": "Privacy | Asli", "*": "Page not found | Asli" };
for (const [path, file] of [["/", "index"], ["/saved", "saved"], ["/privacy", "privacy"], ["*", "404"]]) {
  let html = shell.replace('<div id="root"></div>', () => `<div id="root" data-path="${path}">${render(path)}</div>`);
  if (TITLES[path]) html = html.replace(/<title>.*?<\/title>/, `<title>${TITLES[path]}</title>`);
  writeFileSync(`dist/${file}.html`, html);
  console.log(`prerendered ${file}.html  ${(html.length / 1024).toFixed(0)} KB`);
}
rmSync(".ssr", { recursive: true });
