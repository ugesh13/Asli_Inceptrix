/*
 * Draws the pictures other apps show for this site, from the site itself:
 *   public/og.jpg          1200 x 630, the preview in WhatsApp, Telegram and search
 *   public/touch-icon.png  180 x 180, for a phone's home screen
 * Run it by hand after the look changes, with the site open on port 5173 (npm run build, then npm run preview):
 *   node scripts/make-images.mjs
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });

const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.env.ORIGIN ?? "http://localhost:5173/");
await page.waitForSelector("html.scene-live", { timeout: 20_000 });
await page.addStyleTag({ content: `
  .nav, .lang-btn, .bar-cta, .menu-btn, .hero .btn-row, .sources-line { display: none !important; }
  .bar { zoom: 1.25; } .hero { align-items: center; min-height: 536px !important; padding-bottom: 24px !important; } .hero-text { padding-top: 0 !important; }
  .hero h1 { font-size: 72px !important; } .hero .lead { font-size: 27px !important; max-width: 23ch !important; }` });
await page.waitForTimeout(3500); // the seal has landed and stopped turning
await page.screenshot({ path: "public/og.jpg", type: "jpeg", quality: 88 });

const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
await icon.setContent(`<body style="margin:0;display:grid;place-items:center;height:180px;background:#dad5f0">${readFileSync("public/favicon.svg", "utf8").replace("<svg ", '<svg width="140" height="140" ')}</body>`);
await icon.screenshot({ path: "public/touch-icon.png" });
await browser.close();
