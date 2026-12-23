import { test, expect } from "@playwright/test";

const SIZES: [number, number][] = [[1440, 900], [1280, 720], [1024, 768], [390, 844], [360, 740], [320, 640]];

test.describe("hero layout never overlaps (prompt section 11)", () => {
  for (const [w, h] of SIZES) {
    test(`${w}x${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/?tier=c");
      const a = (await page.locator("h1").boundingBox())!;
      const b = (await page.getByTestId("input-panel").boundingBox())!;
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap, `h1 ${JSON.stringify(a)} panel ${JSON.stringify(b)}`).toBe(false);
      // nothing wider than the viewport (no sideways scroll)
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(w);
      if (w === 1440) {
        expect(Math.abs(b.x - 732)).toBeLessThanOrEqual(2);
        // v3: the dock lives in the #checker section below the hero, not inside the hero
        const hero = (await page.locator(".hero").boundingBox())!;
        expect(b.y).toBeGreaterThanOrEqual(hero.y + hero.height - 2);
      }
      if (w === 390) { expect(Math.round(b.x)).toBe(16); expect(Math.round(b.x + b.width)).toBe(374); }
    });
  }

  test("200% zoom on 1440 (= 720x450 CSS px)", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto("/?tier=c");
    const a = (await page.locator("h1").boundingBox())!;
    const b = (await page.getByTestId("input-panel").boundingBox())!;
    expect(a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(720);
    await ctx.close();
  });

  test("touch targets are at least 48x48", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?tier=c");
    const small = await page.evaluate(() => {
      const bad: string[] = [];
      document.querySelectorAll<HTMLElement>("button, a.btn, .nav a, .wordmark, .check").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || getComputedStyle(el).visibility === "hidden") return;
        if (r.height < 48 || r.width < 48) bad.push(`${el.tagName} "${el.textContent?.trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      });
      return bad;
    });
    expect(small).toEqual([]);
  });
});
