// Runs after `vite build`. Turns the empty shell into finished pages (/, /saved, /privacy, 404), with the CSS
// inline and the font and the main script preloaded, so the first paint needs one request instead of three. Each page
// gets its own title, description and share preview from src/site.ts. Also writes robots.txt and sitemap.xml.
import { readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { render, PAGES, SITE_URL } = await import(pathToFileURL(resolve(".ssr/entry-server.js")).href);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const swap = (html, find, put) => {
  if (!find.test(html)) throw new Error(`not found in dist/index.html: ${find}`);
  return html.replace(find, () => put); // a function, so "$" in the text means nothing special
};

let shell = readFileSync("dist/index.html", "utf8");
const css = /<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/.exec(shell);
if (!css) throw new Error("stylesheet link not found in dist/index.html");
if (readdirSync("dist/assets").filter((f) => f.endsWith(".css")).length > 1) throw new Error("import CSS in src/boot.ts only: a second stylesheet would hold up the main script");
const asset = (name) => {
  const f = readdirSync("dist/assets").filter((f) => name.test(f));
  if (f.length !== 1) throw new Error(`expected one file like ${name} in dist/assets, found ${f.length}`);
  return `/assets/${f[0]}`;
};
shell = shell.replace(css[0], () => `<link rel="modulepreload" href="${asset(/^main-.*\.js$/)}" crossorigin>
    <link rel="preload" href="${asset(/^anek-latin.*\.woff2$/)}" as="font" type="font/woff2" crossorigin><style>${readFileSync(`dist/${css[1]}`, "utf8")}</style>`);

/** What a search engine or a chat app reads about one page. Personal and missing pages stay out of search. */
function head(path) {
  const { title, description } = PAGES[path].en, url = SITE_URL + path;
  if (path === "/saved" || path === "*") return `<meta name="robots" content="noindex">`;
  const og = { type: "website", site_name: "Asli", title, description, url, image: `${SITE_URL}/og.jpg`, "image:width": "1200", "image:height": "630", "image:alt": "A made-up investment tip printed on a sheet of glass, with a gold seal that shows a question mark." };
  return [`<link rel="canonical" href="${esc(url)}">`, ...Object.entries(og).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`), `<meta name="twitter:card" content="summary_large_image">`].join("\n    ");
}

for (const [path, file] of [["/", "index"], ["/saved", "saved"], ["/privacy", "privacy"], ["*", "404"]]) {
  const { title, description } = PAGES[path].en;
  let html = swap(shell, /<title>.*?<\/title>/, `<title>${esc(title)}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}" />\n    ${head(path)}`);
  html = swap(html, /<div id="root"><\/div>/, `<div id="root" data-path="${path}">${render(path)}</div>`);
  writeFileSync(`dist/${file}.html`, html);
  console.log(`prerendered ${file}.html  ${(html.length / 1024).toFixed(0)} KB`);
}

writeFileSync("dist/robots.txt", `User-agent: *\nDisallow: /v1/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/privacy"].map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
rmSync(".ssr", { recursive: true });
