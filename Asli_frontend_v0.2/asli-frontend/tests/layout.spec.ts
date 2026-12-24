import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { HOME, PAGES, TIP, check, expect, openLive, test } from "./base";

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const SIZES: [number, number][] = [[1440, 900], [1280, 720], [1024, 768], [390, 844], [360, 740], [320, 640], [720, 450] /* 1440 at 200% zoom */];

for (const [width, height] of SIZES) {
  test(`${width}x${height}: heading and form keep apart, nothing scrolls sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(HOME);
    const h = (await page.locator("h1").boundingBox())!, form = (await page.getByTestId("input-panel").boundingBox())!, hero = (await page.locator(".hero").boundingBox())!;
    expect(h.y + h.height).toBeLessThanOrEqual(form.y);
    expect(form.y).toBeGreaterThanOrEqual(hero.y + hero.height - 2); // the form has its own section below the first screen
    expect(await sideways(page)).toBe(0);
    if (width === 1440) expect(Math.abs(form.x - 732)).toBeLessThanOrEqual(2);
    if (width === 390) expect([Math.round(form.x), Math.round(form.x + form.width)]).toEqual([16, 374]);
  });
}

test("every page and a full result fit from 320 to 2560 px", async ({ page }) => {
  await page.goto(HOME);
  await check(page, TIP);
  const wide: string[] = [];
  for (const path of ["result", ...PAGES]) {
    if (path !== "result") await page.goto(path + (path === "/" ? "?tier=c" : ""));
    else await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("#result details").forEach((d) => { d.open = true; }));
    for (const width of [320, 360, 390, 430, 600, 768, 820, 1024, 1180, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 800 });
      const over = await sideways(page);
      if (over > 0) wide.push(`${path} at ${width}: ${over}px too wide`);
      // Text that is cut off or runs out of its box.
      wide.push(...await page.evaluate((at) => [...document.querySelectorAll<HTMLElement>("main :is(p, h1, h2, h3, h4, dd, dt, li, button, a, label, span, code)")].filter((el) => {
        if (el.closest(".sr-only, svg, .poster, .hero-visual, .how-visual, [aria-hidden=true]") || !el.getClientRects().length) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && (r.right > innerWidth + 1 || r.left < -1);
      }).slice(0, 3).map((el) => `${at}: <${el.tagName.toLowerCase()} class="${el.className}"> ${el.textContent!.trim().slice(0, 40)}`), `${path} at ${width}`));
    }
  }
  expect(wide).toEqual([]);
});

/** Phones upright and on their side, a tablet, computers, and people who asked their device for less motion. */
const SCREENS: [number, number, "less motion"?][] = [[360, 740], [412, 823], [768, 1024], [1100, 800], [1440, 900], [844, 390], [390, 844, "less motion"], [1440, 900, "less motion"]];
const fontIsLate = (page: Page) => page.route("**/*.woff2", async (r) => { await new Promise((k) => setTimeout(k, 400)); await r.continue(); });

/** Notes every time something on screen moves by itself. */
const watchJumps = (page: Page) => page.addInitScript(() => {
  const jumps: [number, string][] = (window as never as { jumps: [number, string][] }).jumps = [];
  new PerformanceObserver((l) => (l.getEntries() as (PerformanceEntry & { value: number; sources: { node?: Element }[] })[])
    .forEach((e) => jumps.push([e.value, e.sources.map((s) => s.node?.className || s.node?.nodeName).join(", ")]))).observe({ type: "layout-shift", buffered: true });
});
/** What moved, if it adds up to more than anyone would notice. Browsers call 0.1 poor. */
async function jumped(page: Page, path: string) {
  const jumps = await page.evaluate(() => (window as never as { jumps: [number, string][] }).jumps);
  return jumps.reduce((sum, [value]) => sum + value, 0) > 0.01 ? [`${path}: ${JSON.stringify(jumps)}`] : [];
}

for (const [width, height, less] of SCREENS) {
  const screen = `${width}x${height}${less ? `, ${less}` : ""}`;
  test(`${screen}: nothing jumps while a page loads, not even when the font is late`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: less ? "reduce" : "no-preference" });
    await fontIsLate(page);
    await watchJumps(page);
    const bad: string[] = [];
    for (const path of PAGES) {
      const lists = page.waitForResponse("**/v1/sources"); // its answer makes some texts longer
      await page.goto(path);
      await lists;
      await page.waitForFunction(() => document.fonts.check("400 16px 'Anek Latin'"));
      await page.waitForTimeout(200);
      bad.push(...await jumped(page, path));
    }
    expect(bad).toEqual([]);
  });

  test(`${screen}: nothing jumps while a page arrives bit by bit, as on a weak connection`, async ({ page, baseURL }) => {
    test.skip(baseURL!.startsWith("https:"), "the relay below speaks plain http only");
    // The browser asks for the page as usual, but the answer comes through here: the head at once, then a few words at a time.
    const relay = createServer(async (req, res) => {
      const page = await fetch(baseURL + req.url!, { headers: { accept: req.headers.accept! } }), html = await page.text(), body = html.indexOf("<body");
      res.writeHead(page.status, { "content-type": "text/html; charset=utf-8", "content-security-policy": page.headers.get("content-security-policy")!.replaceAll("'self'", baseURL!) });
      res.write(html.slice(0, body));
      for (let at = body; at < html.length; at += 400) {
        res.write(html.slice(at, at + 400));
        await new Promise((next) => setTimeout(next, 30));
      }
      res.end();
    }).listen(0, "127.0.0.1");
    await new Promise((up) => relay.once("listening", up));
    await page.route((url) => PAGES.includes(url.pathname), (r) => r.continue({ url: `http://127.0.0.1:${(relay.address() as AddressInfo).port}${new URL(r.request().url()).pathname}` }));
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: less ? "reduce" : "no-preference" });
    await watchJumps(page);
    const bad: string[] = [];
    for (const path of PAGES) {
      await page.goto(path);
      const { shown, complete } = await page.evaluate(() => ({ shown: performance.getEntriesByName("first-contentful-paint")[0]?.startTime, complete: (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).responseEnd }));
      expect(shown, `${path} should be on screen before all of it is here, or this proves nothing`).toBeLessThan(complete);
      bad.push(...await jumped(page, path));
    }
    relay.close();
    expect(bad).toEqual([]);
  });
}

test("both sides of a comparison stand next to each other on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await check(page, TIP);
  const pairs = await page.locator(".compare").evaluateAll((all) => all.map((c) => { const [a, b] = [...c.children].map((x) => x.getBoundingClientRect()); return { down: Math.abs(a.y - b.y), across: b.x - a.x }; }));
  expect(pairs.length).toBeGreaterThan(3);
  for (const p of pairs) { expect(p.down).toBeLessThan(2); expect(p.across).toBeGreaterThan(50); }
});

for (const [width, height, less] of SCREENS) {
  test(`${width}x${height}${less ? `, ${less}` : ""}: a link to a section shows its heading below the header, and it stays there`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: less ? "reduce" : "no-preference" });
    await fontIsLate(page);
    await page.addInitScript(() => {
      const spots: number[] = (window as never as { spots: number[] }).spots = [];
      const look = () => { const el = location.hash && document.querySelector(location.hash); if (el) spots.push(el.getBoundingClientRect().top); requestAnimationFrame(look); };
      requestAnimationFrame(look);
    });
    for (const id of ["checker", "how", "signs", "faq"]) {
      await page.goto("/privacy"); // or the next one would only be a jump on the same page
      await openLive(page, `/#${id}`);
      await page.waitForFunction(() => document.fonts.check("400 16px 'Anek Latin'"));
      await page.waitForTimeout(300);
      const { gap, spots } = await page.evaluate((s) => ({
        gap: document.querySelector(`#${s} h2`)!.getBoundingClientRect().top - document.querySelector(".bar")!.getBoundingClientRect().bottom,
        spots: (window as never as { spots: number[] }).spots, // where the section stood, picture by picture
      }), id);
      expect(gap, id).toBeGreaterThanOrEqual(0);
      const film = id === "how" && !less && height >= 560; // fills the screen, on phones with the note above the words
      expect(gap, id).toBeLessThan(film ? height * 0.7 : 40);
      const end = spots.at(-1)!, arrived = spots.slice(spots.findIndex((y) => y < height));
      expect(Math.max(...arrived.map((y) => Math.abs(y - end))), `${id} moved: ${arrived.map(Math.round).join(" ")}`).toBeLessThan(3);
    }
  });
}

test("everything you tap on a phone is at least 48 px, or stands in a line of text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const small = async (where: string) => (await page.evaluate(() => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("button, a, summary, input:not([type=file]), .check, .drop-label")) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).visibility === "hidden" || el.closest(".skip, [inert]") || el.matches(".check input, .mark")) continue; // .mark: words in the person's own message
      // WCAG 2.5.8 leaves out links inside a sentence.
      if (getComputedStyle(el).display === "inline" && el.parentElement!.textContent!.trim().length > el.textContent!.trim().length) continue;
      if (r.height < 47.5 || r.width < 47.5) bad.push(`${el.tagName} "${el.textContent!.trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return bad;
  })).map((x) => `${where}: ${x}`);
  const bad: string[] = [];
  await openLive(page);
  await page.locator(".menu-btn").click();
  bad.push(...await small("home"));
  await page.keyboard.press("Escape");
  await check(page, TIP);
  bad.push(...await small("result"));
  for (const path of PAGES.slice(1)) { await page.goto(path); bad.push(...await small(path)); }
  expect([...new Set(bad)]).toEqual([]);
});
