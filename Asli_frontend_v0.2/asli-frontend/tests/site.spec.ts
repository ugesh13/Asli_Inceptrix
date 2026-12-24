import type { Page } from "@playwright/test";
import { HOME, PAGES, TIP, check, expect, openLive, submit, test, verdict } from "./base";

const phone = { width: 390, height: 844 };

test("every page has its own title, one main heading and the right status", async ({ page }) => {
  const titles = new Set<string>();
  for (const path of PAGES) {
    const res = (await page.goto(path))!;
    expect(res.status(), path).toBe(path === "/nothing-here" ? 404 : 200);
    titles.add(await page.title());
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.locator('meta[name="description"]').getAttribute("content"), path).toBeTruthy();
  }
  expect(titles.size).toBe(PAGES.length);
});

test("every link leads somewhere", async ({ page, request, baseURL }) => {
  const found = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    for (const a of await page.locator("a").evaluateAll((all) => all.map((a) => ({ href: a.getAttribute("href")!, target: (a as HTMLAnchorElement).target, rel: (a as HTMLAnchorElement).rel, name: a.textContent + (a.getAttribute("aria-label") ?? "") })))) {
      expect(a.name.trim(), `a link to ${a.href} without a name`).not.toBe("");
      if (a.href.startsWith("http")) { expect(a.target).toBe("_blank"); expect(a.rel).toMatch(/noopener|noreferrer/); }
      found.add(a.href);
    }
  }
  const inside = [...found].filter((h) => h.startsWith("/") || h.startsWith("#")), outside = [...found].filter((h) => !inside.includes(h));
  for (const href of inside.filter((h) => h.startsWith("/"))) {
    const [path, id] = href.split("#");
    const res = await request.get(baseURL + path);
    expect(res.status(), href).toBe(200);
    if (id) expect(await res.text(), href).toContain(`id="${id}"`);
  }
  // Only the official places the project names. A new one should be a decision, not an accident.
  expect(outside.map((h) => new URL(h).host || h).sort()).toEqual(["cybercrime.gov.in", "siportal.sebi.gov.in", "tel:1930", "www.nseindia.com", "www.sebi.gov.in"].sort());
});

test("Back returns to the exact spot, and the message and result survive a visit elsewhere", async ({ page }) => {
  await openLive(page);
  await page.getByRole("link", { name: "How it works" }).first().click();
  await expect(page.locator("#how-title")).toBeFocused();
  await check(page, TIP);
  await page.waitForTimeout(1200); // the scroll to the result
  const before = await page.evaluate(() => scrollY);
  await page.locator(".header a[href='/privacy']").click();
  await expect(page.locator("#privacy-title")).toBeFocused();
  await expect(page).toHaveTitle("Privacy | Asli");
  await page.goBack();
  await expect(verdict(page)).toHaveText("Warning signs in the wording");
  await expect(page.locator("textarea")).toHaveValue(TIP);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before - 3);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(before + 3);
});

test("phone menu: opens, closes with Escape, with a tap outside and after a choice", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto(HOME);
  const menu = page.locator(".menu-btn"), link = page.locator("#nav a[href='/saved']");
  await expect(link).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(link).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.mouse.click(195, 700);
  await expect(link).toBeHidden();
  await menu.click();
  await link.click();
  await expect(page.locator("#saved-title")).toBeFocused();
  await expect(link).toBeHidden();
});

test("keyboard only: skip link, both ways to share a tip, and a check", async ({ page }) => {
  await openLive(page);
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await expect(page.locator(".skip")).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("textarea")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("radio", { name: "Paste text" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Use a screenshot" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "Use a screenshot" })).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Tab");
  await page.keyboard.type("INH990000202");
  for (let i = 0; i < 6 && !(await submit(page).evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(verdict(page)).toBeFocused();
});

/** English sentences on the page, outside of what is meant to be English (sample messages, codes, "English original"). */
const englishLeft = (page: Page) => page.evaluate(() => {
  const left: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent!.trim(), el = n.parentElement!;
    if (el.closest("script, style, noscript, textarea, svg, q, code, [lang=en], .mark, .reading-text, .compare dd, .rec dd, .upi-id, .claimed, .note-art, .poster")) continue;
    if (!/[\u0900-\u097f]/.test(text) && (text.match(/[A-Za-z]{2,}/g) ?? []).filter((w) => !/^(Asli|SEBI|NSE|India|UPI|ID|Check|WhatsApp|Telegram|Android|iPhone|IP|Stock|Winners|VIP|Print)$/.test(w)).length) left.push(text.slice(0, 80));
  }
  return left;
});

test("Hindi: chosen once, kept, and complete on every page and in a result", async ({ page }) => {
  await page.goto(HOME);
  await page.getByRole("button", { name: "हिंदी" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await page.locator("textarea").fill(TIP);
  await page.locator("form.dock button[type=submit]").click();
  await expect(verdict(page)).toHaveText("संदेश की भाषा में चेतावनी के संकेत");
  expect(await englishLeft(page)).toEqual([]);
  // The server's own English words are one tap away.
  const claim = page.locator(".claim").first();
  await claim.locator("summary").click();
  await expect(claim.locator(".rec [lang=en], .rec div[lang=en]").first()).toBeVisible();
  for (const path of PAGES) {
    await openLive(page, path);
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    expect(await englishLeft(page), path).toEqual([]);
  }
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("typing before the app has loaded is not lost", async ({ page }) => {
  let release = () => {};
  const wait = new Promise<void>((r) => { release = r; });
  await page.route("**/assets/*.js", async (r) => { await wait; await r.continue(); });
  await page.goto(HOME, { waitUntil: "commit" });
  await page.locator("textarea").fill("INH990000202");
  await page.locator(".consent input").check();
  release();
  await expect(page.locator(".counter")).toHaveText("12 / 4,000");
  await expect(page.locator("textarea")).toHaveValue("INH990000202");
  await submit(page).click();
  await expect(verdict(page)).toHaveText("Warning sign");
  await expect(page.getByText("Saved for 30 days")).toBeVisible();
});

test("a button pressed before the app has loaded does its job once it can", async ({ page }) => {
  let release = () => {}, checks = 0;
  const wait = new Promise<void>((r) => { release = r; });
  page.on("request", (r) => { if (r.url().endsWith("/v1/check")) checks++; });
  await page.route("**/assets/main-*.js", async (r) => { await wait; await r.continue(); });
  await page.goto(HOME, { waitUntil: "domcontentloaded" });
  await page.locator("textarea").fill("INH990000202");
  await submit(page).click();
  await submit(page).click(); // people press again when nothing happens
  release();
  await expect(verdict(page)).toHaveText("Warning sign");
  await expect(verdict(page)).toBeFocused();
  expect(checks).toBe(1);
});

test("a button pressed at any moment while the app starts does its job, once", async ({ page }) => {
  // Between "the code has run" and "the page is taken over" lies a while on a slow phone. A press must not get lost there, nor count twice.
  let checks = 0;
  page.on("request", (r) => { if (r.url().endsWith("/v1/check")) checks++; });
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => { document.querySelector("textarea")!.value = "INH990000202"; }));
  for (const [round, delay] of [0, 1, 5, 15, 40].entries()) for (const button of ["form.dock [type=submit]", ".lang-btn"]) {
    await page.route("**/assets/main-*.js", async (r) => {
      const res = await r.fetch(), press = `document.querySelector(${JSON.stringify(button)}).click()`;
      await r.fulfill({ response: res, body: `${await res.text()}\n;${delay ? `setTimeout(() => ${press}, ${delay})` : press};` });
    });
    await openLive(page);
    if (button === ".lang-btn") {
      await page.waitForTimeout(100);
      await expect(page.locator("html")).toHaveAttribute("lang", "hi"); // pressed twice it would be English again
      await page.evaluate(() => localStorage.clear());
    } else {
      await expect(verdict(page)).toHaveText("Warning sign");
      expect(checks).toBe(round + 1);
    }
    await page.unroute("**/assets/main-*.js");
  }
});

test("Enter pressed in a field before the app has loaded does its job once it can", async ({ page }) => {
  let release = () => {};
  const wait = new Promise<void>((r) => { release = r; });
  await page.route("**/assets/main-*.js", async (r) => { await wait; await r.continue(); });
  await page.goto("/saved", { waitUntil: "domcontentloaded" });
  await page.locator("#saved-id").fill("3f2b8c1e-9d4a-4f6b-8a2c-5e7d1b0c9a34"); // nobody's
  await page.locator("#saved-token").fill("not-a-real-token");
  await page.keyboard.press("Enter");
  release();
  await expect(page.locator(".lookup .notice")).toContainText("We couldn't find that check.");
  await expect(page).toHaveURL(/\/saved$/); // and neither code ended up in the address
});

test("an app that never arrives: the page says so and can be loaded again", async ({ page }) => {
  await page.route("**/assets/main-*.js", (r) => r.abort("connectionreset"));
  await page.goto(HOME);
  await expect(page.getByRole("alert")).toContainText("This page didn't load fully");
  await page.unroute("**/assets/main-*.js");
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Load it again" }).click()]);
  await check(page, "INH990000202");
  await expect(verdict(page)).toHaveText("Warning sign");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("parts that load later may be gone, as in a tab that was open during a deploy: the rest still works", async ({ page }) => {
  const asked = new Set<string>();
  await page.route(/\/assets\/(Scene|lenis|ProofCard)-.*\.js/, async (r) => { asked.add(r.request().url().split("/").pop()!.split("-")[0]); await r.fulfill({ contentType: "text/javascript", body: "throw new Error('gone')" }); });
  await page.goto("/");
  await expect.poll(() => [...asked].sort()).toEqual(["Scene", "lenis"]);
  await expect(page.locator(".hero .poster")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await check(page, "INH990000202");
  await expect(verdict(page)).toHaveText("Warning sign");
  await page.getByRole("button", { name: "Save as image" }).click();
  await expect(page.getByText("Use Print instead.")).toBeVisible();
});

test("two links pressed at once: the last one wins", async ({ page }) => {
  await openLive(page);
  await page.evaluate(() => { for (const to of ["/privacy", "/saved"]) document.querySelector<HTMLElement>(`#nav a[href="${to}"]`)!.click(); });
  await expect(page.locator("#saved-title")).toBeFocused();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(page.locator("h1")).toHaveCount(1);
});

test.describe("motion", () => {
  test("a device that asks for less motion gets a still page and never downloads the 3D", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => { if (/(Scene|lenis)-.*\.js/.test(r.url())) asked.push(r.url()); });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(1500);
    expect(asked).toEqual([]);
    await expect(page.locator(".hero .poster")).toBeVisible();
    await expect(page.locator(".motion-toggle")).toHaveCount(0); // nothing to switch: the device decided
    await expect(page.locator(".how-step .how-body p")).toHaveCount(3);
    for (const p of await page.locator(".how-step .how-body p").all()) await expect(p).toBeVisible();
  });

  test("motion can be switched off, and the choice is kept", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/scene-live/, { timeout: 20_000 });
    await page.locator(".motion-toggle").click();
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveClass(/scene-live/);
    await expect(page.locator(".hero .poster")).toBeVisible();
    await page.reload();
    await expect(page.locator(".motion-toggle")).toHaveText("Turn motion on");
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("the 3D runs, and scrolling past 'How it works' never moves the page around it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?tier=a");
    await expect(page.locator("html")).toHaveClass(/scene-live/, { timeout: 20_000 });
    await expect(page.locator("html")).toHaveClass(/lenis/);
    await expect(page.locator("canvas")).toBeVisible();
    const seen = new Set<string>(), steps = new Set<string | null>();
    const [top, tall] = await page.evaluate(() => { const el = document.getElementById("how")!; return [el.offsetTop, el.offsetHeight - innerHeight]; });
    for (let i = 0; i <= 10; i++) {
      await page.evaluate((y) => scrollTo(0, y), top + (tall * i) / 10);
      await page.waitForTimeout(250);
      const now = await page.evaluate(() => ({ page: document.documentElement.scrollHeight, header: document.querySelector(".bar")!.getBoundingClientRect().height, step: document.querySelector(".how-step[data-active=true] h3")!.textContent }));
      seen.add(`${now.page} ${now.header}`); steps.add(now.step);
    }
    expect([...seen]).toHaveLength(1);
    expect(steps.size).toBe(3);
  });

  test("going back and forth twenty times leaves one canvas and no graphics leak", async ({ page }) => {
    await page.goto("/?tier=b");
    await expect(page.locator("html")).toHaveClass(/scene-live/, { timeout: 20_000 });
    for (let i = 0; i < 10; i++) {
      await page.locator(".footer a[href='/privacy']").evaluate((a: HTMLElement) => a.click());
      await expect(page.locator("#privacy-title")).toBeVisible();
      await page.locator(".wordmark").first().evaluate((a: HTMLElement) => a.click());
      await expect(page.locator("#hero-title")).toBeVisible();
    }
    await expect(page.locator("html")).toHaveClass(/scene-live/, { timeout: 20_000 });
    await expect(page.locator("canvas")).toHaveCount(1); // Chrome also warns above 16 live WebGL contexts, and any warning fails a test here
  });
});
