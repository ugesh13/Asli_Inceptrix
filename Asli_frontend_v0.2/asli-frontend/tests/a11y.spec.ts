import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { PAGES, TIP, canReadImages, check, expect, openLive, test } from "./base";

const violations = async (page: Page, where: string) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze())
  .violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id} ${n.target.join(" ")} ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`));

for (const lang of ["en", "hi"]) for (const width of [1440, 390]) {
  test(`axe finds nothing (WCAG 2.2 AA), ${lang}, ${width} px`, async ({ page }) => {
    const found: string[] = [];
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((l) => localStorage.setItem("asli-lang", l), lang);
    for (const path of PAGES) { await openLive(page, path); found.push(...await violations(page, path)); }
    await canReadImages(page);
    await openLive(page);
    if (width === 390) await page.locator(".menu-btn").click();
    await page.locator('button[data-mode="image"]').click();
    found.push(...await violations(page, "menu and screenshot"));
    await page.locator('button[data-mode="text"]').click();
    await page.locator("form.dock button[type=submit]").click();
    found.push(...await violations(page, "mistake"));
    await page.locator("textarea").fill(TIP);
    await page.locator(".consent input").check();
    await page.locator("form.dock button[type=submit]").click();
    await expect(page.locator("#saved-card")).toBeVisible();
    await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("details").forEach((d) => { d.open = true; }));
    found.push(...await violations(page, "result"));
    expect(found).toEqual([]);
  });
}

/**
 * Axe can't see through a canvas, so this measures it: every line of text on the screen against the pixels behind it.
 * Two pictures of the same moment are too much to ask of a moving scene, so the text is hidden and only the backdrop is taken.
 */
async function faintText(page: Page, where: string): Promise<string[]> {
  const lines = await page.evaluate(() => {
    const out: { text: string; x: number; y: number; w: number; h: number; color: string; need: number }[] = [];
    const bar = document.querySelector(".bar")!.getBoundingClientRect();
    const walk = document.createTreeWalker(document.querySelector(".app")!, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement!, cs = getComputedStyle(el);
      if (!n.textContent!.trim() || !el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) /* a closed "Evidence and limits" */ || el.closest(".sr-only, svg, .poster, .skip, [aria-disabled=true], :disabled")) continue;
      let seen = 1;
      for (let p: Element | null = el; p; p = p.parentElement) seen *= parseFloat(getComputedStyle(p).opacity);
      if (seen < 0.95) continue; // fading in or out
      const range = document.createRange(); range.selectNodeContents(n);
      const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && parseFloat(cs.fontWeight) >= 700);
      for (const r of range.getClientRects()) {
        const inBar = !!el.closest(".header");
        if (r.width < 3 || r.top < (inBar ? 0 : bar.bottom + 40 /* the bar's shadow */) || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue;
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (top && !el.contains(top) && !top.contains(el)) continue; // covered by something else
        out.push({ text: n.textContent!.trim().slice(0, 30), x: r.x, y: r.y + r.height * 0.18, w: r.width, h: r.height * 0.64, color: cs.color, need: large ? 3 : 4.5 });
      }
    }
    return out;
  });
  const hide = await page.addStyleTag({ content: ".app *, .app *::before, .app *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important; } .app :is(a, button, summary, label, p, h2, h3, h4) > svg { opacity: 0 !important; }" });
  const picture = (await page.screenshot()).toString("base64");
  await hide.evaluate((el: HTMLElement) => el.remove());
  return page.evaluate(async ({ lines, picture, where }) => {
    const img = new Image(); img.src = `data:image/png;base64,${picture}`; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!; ctx.drawImage(img, 0, 0);
    const one = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (s: string) => { one.clearRect(0, 0, 1, 1); one.fillStyle = s; one.fillRect(0, 0, 1, 1); const d = one.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const k = img.width / innerWidth, bad: string[] = [];
    for (const l of lines) {
      const [r, g, b, a] = rgba(l.color), d = ctx.getImageData(Math.round(l.x * k), Math.round(l.y * k), Math.max(1, Math.round(l.w * k)), Math.max(1, Math.round(l.h * k))).data, all: number[] = [];
      for (let i = 0; i < d.length; i += 4) {
        const f = lum(r * a + d[i] * (1 - a), g * a + d[i + 1] * (1 - a), b * a + d[i + 2] * (1 - a)), back = lum(d[i], d[i + 1], d[i + 2]);
        all.push((Math.max(f, back) + 0.05) / (Math.min(f, back) + 0.05));
      }
      all.sort((x, y) => x - y);
      const worst = all[Math.floor(all.length * 0.02)]; // the faintest spot, leaving out stray pixels such as an underline's edge
      if (worst < l.need) bad.push(`${where}: "${l.text}" ${worst.toFixed(2)} of ${l.need}`);
    }
    return [...new Set(bad), `measured ${lines.length}`];
  }, { lines, picture, where });
}

for (const [width, height, tier] of [[1440, 900, "a"], [1440, 900, "c"], [390, 844, "b"], [390, 844, "c"]] as const) {
  test(`text is readable over what is really behind it: ${width} px, ${tier === "c" ? "still picture" : "3D"}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await page.goto(`/?tier=${tier}`);
    if (tier !== "c") await expect(page.locator("html")).toHaveClass(/scene-live/, { timeout: 20_000 });
    await check(page, TIP);
    await page.waitForTimeout(1500);
    const faint: string[] = [], tall = await page.evaluate(() => document.documentElement.scrollHeight);
    let lines = 0;
    for (let y = 0; y < tall - height / 2; y += height * 0.8) {
      await page.evaluate((to) => scrollTo({ top: to, behavior: "instant" }), y);
      await page.waitForTimeout(500);
      const found = await faintText(page, `${Math.round(y)}px down`);
      lines += Number(found.pop()!.split(" ")[1]);
      faint.push(...found);
    }
    test.info().annotations.push({ type: "lines measured", description: String(lines) });
    expect(lines).toBeGreaterThan(80);
    expect(faint).toEqual([]);
  });
}
