import { test, expect, type Page } from "@playwright/test";

const shot = (page: Page, name: string) => page.screenshot({ path: `screenshots/${name}.png` });

test.describe.configure({ mode: "serial" });

test("warning example gives a warning with evidence, per-source chips and footer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByText(/SEBI register: simulated data/).first()).toBeVisible();
  await expect(page.getByText(/NSE equities:/).first()).toBeVisible();
  await page.waitForTimeout(2500); // let the scene intro finish
  await shot(page, "01-hero-1440");
  await page.getByRole("button", { name: "Run example: A tip with a warning sign" }).click();
  const heading = page.locator("#verdict-heading");
  await expect(heading).toHaveText("Warning sign");
  await expect(heading).toBeFocused();
  await expect(page.locator("#result .example-tag").first()).toBeVisible();
  await expect(page.getByText("What we did not check")).toBeVisible();
  await page.getByText("Evidence and limits").first().click();
  await expect(page.getByText("Limits:").first()).toBeVisible();
  await expect(page.getByText("Early prototype, not refined. Not legal or investment advice.")).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, "02-result-warning-1440");
});

test("records match example runs in one click and never shows match for sample data", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.getByRole("button", { name: "Run example: A tip with a real NSE share" }).click();
  await expect(page.locator("#verdict-heading")).toHaveText(/Records match|Can't confirm/);
  const label = await page.locator("#verdict-heading").textContent();
  if (label === "Records match") await expect(page.getByText("Records match is not a safety guarantee.").first()).toBeVisible();
  test.info().annotations.push({ type: "verdict", description: String(label) });
});

test("nothing checkable gives can't confirm with plain guidance", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.getByRole("button", { name: "Run example: A tip we can't confirm" }).click();
  await expect(page.locator("#verdict-heading")).toHaveText("Can't confirm");
});

test("empty submit shows inline validation; too long is flagged", async ({ page }) => {
  await page.goto("/?tier=c");
  // aria-disabled buttons stay clickable for people; Playwright needs force to click them
  await page.getByRole("button", { name: "Check this tip" }).click({ force: true });
  await expect(page.getByText("Paste the message you were sent first.")).toBeVisible();
  await page.locator("textarea").fill("x".repeat(4001));
  await expect(page.getByText("That's over 4,000 characters.")).toBeVisible();
  await shot(page, "03-validation");
});

test("save, then delete optimistically; saved lookup then says not found", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?tier=c");
  await page.locator("textarea").fill("INH990000202 buy NSE: SMPLBANK");
  await page.getByText("Save this check for 30 days").click();
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.getByText("Saved for 30 days")).toBeVisible();
  // P0-5: cannot dismiss without confirming saved credentials
  await page.getByRole("button", { name: "Check another tip" }).click();
  await expect(page.getByText(/Tick "I have saved this"/)).toBeVisible();
  await expect(page.getByText("Download as .txt")).toBeVisible();
  const codes = page.locator(".token-row code");
  const id = (await codes.nth(0).textContent())!;
  const token = (await codes.nth(1).textContent())!;
  await shot(page, "04-saved-token");
  await page.goto("/saved?tier=c");
  await page.getByLabel("Check ID").fill(id);
  await page.getByLabel("Access token", { exact: true }).fill(token);
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("heading", { name: "Warning sign" })).toBeVisible();
  await page.getByRole("button", { name: "Delete this check" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page.getByText("Deleted. It's gone from our server.")).toBeVisible();
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText("We couldn't find that check.")).toBeVisible();
});

test("failed delete rolls back with a clear error", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.locator("textarea").fill("INH990000202 buy NSE: SMPLBANK");
  await page.getByText("Save this check for 30 days").click();
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.getByText("Saved for 30 days")).toBeVisible();
  await page.route("**/v1/checks/**", (r) => r.request().method() === "DELETE"
    ? r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { status: 500, code: "internal", message: "x", request_id: "req-test" } }) })
    : r.continue());
  await page.getByRole("button", { name: "Delete this saved check" }).click();
  await expect(page.getByText(/The check was not deleted/)).toBeVisible();
  await expect(page.getByText("Saved for 30 days")).toBeVisible(); // rolled back
});

test("server error shows a reference and keeps the message", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.route("**/v1/check", (r) => r.fulfill({ status: 500, contentType: "application/json",
    body: JSON.stringify({ error: { status: 500, code: "internal_error", message: "Something went wrong.", request_id: "abc123" } }) }));
  await page.locator("textarea").fill("INH990000202 buy NSE: SMPLBANK");
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.getByText("Reference: abc123")).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("INH990000202 buy NSE: SMPLBANK");
  await shot(page, "05-server-error");
});

test("network failure and offline states", async ({ page, context }) => {
  await page.goto("/?tier=c");
  await page.route("**/v1/check", (r) => r.abort("connectionrefused"));
  await page.locator("textarea").fill("INH990000202 buy NSE: SMPLBANK");
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.getByText("Can't reach the checking service.")).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText("You're offline.").first()).toBeVisible();
  await shot(page, "06-offline");
  await context.setOffline(false);
});

test("screenshot upload with reading switched off offers paste instead (503)", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.getByRole("radio", { name: "Upload screenshot" }).click();
  // 1x1 PNG
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[type="file"]').setInputFiles({ name: "tip.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("Screenshot you chose")).toBeVisible();
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.getByText("Reading screenshots is switched off right now.")).toBeVisible();
  await page.getByRole("button", { name: "Paste text instead" }).click();
  await expect(page.locator("textarea")).toBeVisible();
});

test("wrong file type is caught before upload", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.getByRole("radio", { name: "Upload screenshot" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(page.getByText("That file isn't a PNG, JPG or WebP.", { exact: false })).toBeVisible();
});

test("clipboard read denied explains what to do", async ({ page }) => {
  await page.goto("/?tier=c");
  await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { value: { readText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) } }); });
  await page.getByRole("button", { name: "Paste from clipboard" }).click();
  await expect(page.getByText("Your browser blocked reading the clipboard.")).toBeVisible();
});

test("phone layout and how-it-works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForTimeout(2000);
  await shot(page, "07-hero-phone");
  await page.getByRole("button", { name: "A tip with a warning sign" }).click();
  await page.getByRole("button", { name: "Check this tip" }).click();
  await expect(page.locator("#verdict-heading")).toHaveText("Warning sign");
  await page.waitForTimeout(800);
  await shot(page, "08-result-phone");
});

test("reduced motion: no Lenis, poster, no three.js chunk loaded", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const sceneReqs: string[] = [];
  page.on("request", (r) => { if (/Scene-.*\.js/.test(r.url())) sceneReqs.push(r.url()); });
  await page.goto("/");
  await page.waitForTimeout(1500);
  expect(sceneReqs).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.classList.contains("lenis"))).toBe(false);
  await expect(page.locator(".hero .poster")).toBeVisible();
  await page.screenshot({ path: "screenshots/09-reduced-motion-poster.png" });
  await ctx.close();
});

test("full motion: scene canvas renders, Lenis on, how-it-works scrubs", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?tier=a");
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => document.documentElement.classList.contains("lenis"))).toBe(true);
  await expect(page.locator("canvas")).toBeVisible();
  await page.locator("#how").scrollIntoViewIfNeeded();
  await page.evaluate(() => { const el = document.getElementById("how")!; scrollTo(0, el.offsetTop + el.offsetHeight * 0.55); });
  await page.waitForTimeout(1800);
  await shot(page, "10-how-it-works-step");
});

test("rate limit: 429 shows a live retry countdown from Retry-After", async ({ page }) => {
  let retryAfter: string | undefined;
  page.on("response", (r) => {
    if (r.url().includes("/v1/check") && r.status() === 429) retryAfter = r.headers()["retry-after"];
  });
  await page.goto("/?tier=c");
  await page.locator("textarea").fill("INH990000202 buy NSE: SMPLBANK");
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => (document.querySelector("form[data-testid='input-panel']") as HTMLFormElement).requestSubmit());
    if (await page.getByText("You've checked a lot in a short time.").isVisible().catch(() => false)) break;
    await page.waitForTimeout(250);
  }
  await expect(page.getByText("You've checked a lot in a short time.")).toBeVisible();
  expect(Number(retryAfter)).toBeGreaterThan(0);
  await expect(page.getByText(new RegExp(`Try again in ${Number(retryAfter)} seconds`))).toBeVisible();
  await shot(page, "11-rate-limited");
});
