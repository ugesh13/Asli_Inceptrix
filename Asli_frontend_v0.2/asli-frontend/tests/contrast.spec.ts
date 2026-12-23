import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

interface Target {
  id: number;
  label: string;
  selector: string;
  checkPlaceholder?: boolean;
}

const TARGETS: Target[] = [
  { id: 1, label: ".wordmark", selector: ".wordmark > span" },
  { id: 2, label: ".source-chip", selector: ".source-chip" },
  { id: 3, label: 'a[href$="/#how"]', selector: '#nav a[href$="/#how"]' },
  { id: 4, label: 'a[href$="saved"]', selector: '#nav a[href$="saved"]' },
  { id: 5, label: '#nav > a[href$="privacy"]', selector: '#nav > a[href$="privacy"][data-link="true"]' },
  { id: 6, label: "#hero-title", selector: "#hero-title" },
  { id: 7, label: ".lead", selector: ".lead" },
  { id: 8, label: "sources li:nth-child(1)", selector: ".sources-line li:nth-child(1)" },
  { id: 9, label: "sources li:nth-child(1) > .tnum", selector: ".sources-line li:nth-child(1) > .tnum" },
  { id: 10, label: "sources li:nth-child(2)", selector: ".sources-line li:nth-child(2)" },
  { id: 11, label: "sources li:nth-child(2) > .tnum", selector: ".sources-line li:nth-child(2) > .tnum" },
  { id: 12, label: 'button[data-mode="image"]', selector: 'button[data-mode="image"]' },
  { id: 13, label: "textarea (placeholder)", selector: "textarea.textarea", checkPlaceholder: true },
  { id: 14, label: ".counter", selector: ".counter" },
  { id: 15, label: ".field-tools > .btn-text", selector: ".field-tools > .btn-text.btn[type='button']" },
  { id: 16, label: ".check > span", selector: ".check > span" },
  { id: 17, label: "span > a[href$='privacy']", selector: ".check > span > a[href$='privacy'][data-link='true']" },
  { id: 18, label: "#submit-reason", selector: "#submit-reason" },
];

interface Row {
  id: number;
  label: string;
  fg: string;
  worstBg: string;
  ratio: number;
  required: number;
  pass: boolean;
  note?: string;
}

async function measureTarget(page: Page, t: Target): Promise<Row> {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return null;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
    const rects = el.getClientRects();
    const r = (cs.display === "inline" && rects.length > 0) ? rects[0] : el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, t.selector);
  const vp = page.viewportSize()!;
  if (!box || box.width < 1 || box.height < 1) {
    return { id: t.id, label: t.label, fg: "-", worstBg: "-", ratio: 0, required: 4.5, pass: true, note: "hidden" };
  }

  const inset = t.selector === ".sample-pill" ? 4 : t.selector === "textarea.textarea" ? 16 : 0;
  const headerBottom = t.id >= 6 ? 74 : 0; // avoid clipping under the 72px sticky header when scrolled
  const x = Math.max(0, Math.floor(box.x + inset));
  const y = Math.max(headerBottom, Math.floor(box.y + inset));
  const x2 = Math.min(vp.width, Math.ceil(box.x + box.width - inset));
  const y2 = Math.min(vp.height, Math.ceil(box.y + box.height - inset));
  if (x2 - x < 2 || y2 - y < 2) {
    return { id: t.id, label: t.label, fg: "-", worstBg: "-", ratio: 0, required: 4.5, pass: true, note: "offscreen" };
  }

  const styles = await page.evaluate(
    ({ sel, checkPlaceholder }) => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      const color = checkPlaceholder ? getComputedStyle(el, "::placeholder").color : cs.color;
      return {
        color,
        fontSize: parseFloat(cs.fontSize),
        fontWeight: parseFloat(cs.fontWeight) || 400,
        opacity: parseFloat(cs.opacity) || 1,
      };
    },
    { sel: t.selector, checkPlaceholder: !!t.checkPlaceholder },
  );
  if (!styles) {
    return { id: t.id, label: t.label, fg: "-", worstBg: "-", ratio: 0, required: 4.5, pass: true, note: "missing" };
  }

  // Hide all foreground text/icons/borders of measured controls without altering backgrounds
  await page.evaluate(() => {
    document.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((ta) => {
      ta.dataset.origPh = ta.placeholder;
      ta.placeholder = "";
    });
  });
  await page.addStyleTag({
    content: `
      .app, .app * {
        color: transparent !important;
        caret-color: transparent !important;
        text-shadow: none !important;
        text-decoration-color: transparent !important;
        -webkit-text-fill-color: transparent !important;
      }
      .app svg { opacity: 0 !important; }
      /* v3: gradient text paints its fill as a background; strip it so only the real backdrop is measured */
      .grad-text, .stat-n { background: none !important; }
      .textarea, .sample-pill, .source-chip { border-color: transparent !important; }
    `,
  });
  const buf = await page.screenshot({ clip: { x, y, width: x2 - x, height: y2 - y } });
  await page.evaluate(() => {
    document.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((ta) => {
      if (ta.dataset.origPh !== undefined) {
        ta.placeholder = ta.dataset.origPh;
        delete ta.dataset.origPh;
      }
    });
    const tags = document.querySelectorAll("style");
    const last = tags[tags.length - 1];
    if (last?.textContent?.includes("caret-color: transparent")) last.remove();
  });

  const b64 = buf.toString("base64");
  const result = await page.evaluate(
    async ({ b64, fgStr, opacity }) => {
      function parseRgba(s: string): [number, number, number, number] {
        const m = s.match(/rgba?\(([^)]+)\)/);
        if (!m) return [255, 255, 255, 1];
        const parts = m[1].split(",").map((p) => parseFloat(p.trim()));
        return [parts[0], parts[1], parts[2], parts[3] ?? 1];
      }
      function lin(c: number): number {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      }
      function lum(r: number, g: number, b: number): number {
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      }
      function contrast(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
        const l1 = lum(r1, g1, b1);
        const l2 = lum(r2, g2, b2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      const [fr, fg, fb, faRaw] = parseRgba(fgStr);
      const fa = faRaw * opacity;

      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("img load failed"));
      });
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;

      let minRatio = Infinity;
      let worst = [0, 0, 0];
      // Sample every 2nd pixel if large to keep fast
      const step = data.length > 40000 * 4 ? 8 : 4;
      for (let i = 0; i < data.length; i += step) {
        const br = data[i];
        const bg = data[i + 1];
        const bb = data[i + 2];
        // Composite fg over bg if fg has alpha < 1
        const er = fa < 1 ? fr * fa + br * (1 - fa) : fr;
        const eg = fa < 1 ? fg * fa + bg * (1 - fa) : fg;
        const eb = fa < 1 ? fb * fa + bb * (1 - fa) : fb;
        const r = contrast(er, eg, eb, br, bg, bb);
        if (r < minRatio) {
          minRatio = r;
          worst = [br, bg, bb];
        }
      }
      const hex = (n: number) => n.toString(16).padStart(2, "0");
      return {
        ratio: Math.round(minRatio * 100) / 100,
        worstHex: `#${hex(worst[0])}${hex(worst[1])}${hex(worst[2])}`,
        fgHex: `#${hex(Math.round(fr))}${hex(Math.round(fg))}${hex(Math.round(fb))}${fa < 1 ? `@${fa.toFixed(2)}` : ""}`,
      };
    },
    { b64, fgStr: styles.color, opacity: styles.opacity },
  );

  const isLarge = styles.fontSize >= 24 || (styles.fontSize >= 18.66 && styles.fontWeight >= 700);
  const required = isLarge ? 3.0 : 4.5;
  return {
    id: t.id,
    label: t.label,
    fg: result.fgHex,
    worstBg: result.worstHex,
    ratio: result.ratio,
    required,
    pass: result.ratio >= required,
  };
}

function printTable(title: string, rows: Row[]) {
  console.log(`\n=== ${title} ===`);
  console.log("ID | Element                         | Text      | Worst Bg | Ratio | Req | Status");
  console.log("---|---------------------------------|-----------|----------|-------|-----|-------");
  for (const r of rows) {
    const status = r.note ? r.note : r.pass ? "PASS" : "FAIL";
    console.log(
      `${String(r.id).padStart(2)} | ${r.label.padEnd(31)} | ${r.fg.padEnd(9)} | ${r.worstBg.padEnd(8)} | ${r.ratio.toFixed(2).padStart(5)} | ${r.required.toFixed(1).padStart(3)} | ${status}`,
    );
  }
}

test.describe("WCAG 2.2 AA contrast measurement", () => {
  test("measure 18 targets across viewports, scroll, 3D camera states & poster", async ({ page }) => {
    test.setTimeout(120_000);
    const measureOnly = process.env.MEASURE_ONLY === "1";

    // 1. Desktop 1440x900, scroll 0, 3D hero camera
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForSelector(".sources-line li");
    await page.waitForTimeout(1800);
    if (measureOnly) {
      await page.screenshot({ path: "screenshots/before-hero-1440.png" });
      await page.locator(".header").screenshot({ path: "screenshots/before-header-1440.png" });
    } else {
      await page.screenshot({ path: "screenshots/after-hero-1440.png" });
      await page.locator(".header").screenshot({ path: "screenshots/after-header-1440.png" });
    }

    const desktopHero: Row[] = [];
    for (const t of TARGETS) desktopHero.push(await measureTarget(page, t));
    printTable("1440x900 | scroll=0 | 3D Hero", desktopHero);

    // 2. Desktop 1440x900, mid-page scroll (header scrolled + read/check camera)
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.waitForTimeout(600);
    const desktopMid: Row[] = [];
    for (const t of TARGETS) desktopMid.push(await measureTarget(page, t));
    printTable("1440x900 | scroll=420 (mid-page) | 3D", desktopMid);

    // 3. Desktop 1440x900, 3D camera positions via scroll/interaction (read, check, report)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator("textarea.textarea").focus();
    await page.waitForTimeout(400);
    const headerFocused: Row[] = [];
    for (const t of TARGETS.slice(0, 7)) headerFocused.push(await measureTarget(page, t));
    printTable("1440x900 | 3D Reading Camera", headerFocused);

    // 4. Desktop 1440x900, Tier C still-poster fallback
    await page.goto("/?tier=c");
    await page.waitForSelector(".sources-line li");
    await page.waitForTimeout(300);
    const posterRows: Row[] = [];
    for (const t of TARGETS) posterRows.push(await measureTarget(page, t));
    printTable("1440x900 | scroll=0 | Poster (tier=c)", posterRows);

    // 5. Mobile 390x844, scroll 0, 3D scene
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForSelector(".sources-line li");
    await page.waitForTimeout(1800);
    const mobileHero: Row[] = [];
    for (const t of TARGETS) mobileHero.push(await measureTarget(page, t));
    printTable("390x844 | scroll=0 | 3D Hero", mobileHero);

    if (!measureOnly) {
      // Also capture after-result screenshot
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/?tier=c");
      await page.getByRole("button", { name: "A tip with a warning sign" }).click();
      await page.getByRole("button", { name: "Check this tip" }).click();
      await expect(page.locator("#verdict-heading")).toHaveText("Warning sign");
      await page.screenshot({ path: "screenshots/after-result-1440.png" });

      const all = [...desktopHero, ...desktopMid, ...headerFocused, ...posterRows, ...mobileHero];
      const failures = all.filter((r) => !r.note && !r.pass);
      expect(failures, `Contrast failures: ${JSON.stringify(failures)}`).toHaveLength(0);
    }
  });

  test("axe-core WCAG 2.2 AA audit", async ({ page }) => {
    const measureOnly = process.env.MEASURE_ONLY === "1";
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#how");
    await page.waitForSelector(".sources-line li");
    await page.waitForTimeout(1500);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    const contrastIncomplete = results.incomplete.filter((i) => i.id === "color-contrast");
    const incompleteNodes = contrastIncomplete.flatMap((i) => i.nodes.map((n) => n.target.join(" ")));
    console.log(`\nAxe violations: ${results.violations.length}`);
    console.log(`Axe color-contrast incomplete: ${incompleteNodes.length} nodes`);
    if (incompleteNodes.length > 0) console.log(incompleteNodes);
    if (results.violations.length > 0) {
      console.log(JSON.stringify(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2));
    }

    if (!measureOnly) {
      expect(results.violations).toHaveLength(0);
    }
  });
});
