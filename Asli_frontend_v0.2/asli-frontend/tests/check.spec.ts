import { readFileSync } from "node:fs";
import { BAD_TIP, HOME, TIP, answerWith, canReadImages, check, expect, failure, openLive, submit, test, verdict } from "./base";

const png = (bytes = 68) => ({ name: "tip.png", mimeType: "image/png", buffer: Buffer.concat([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], bytes) });

test.describe("results", () => {
  test.beforeEach(({ page }) => page.goto(HOME));

  test("first example: a warning, with the evidence behind it", async ({ page }) => {
    await expect(page.locator(".sources-line")).toContainText("SEBI register: simulated data");
    await expect(page.locator(".sources-line")).toContainText("NSE equities: official snapshot");
    await page.getByRole("button", { name: "Run example: A tip with a warning sign" }).click();
    await expect(verdict(page)).toHaveText("Warning signs in the wording");
    await expect(page.locator(".verdict .finding")).toContainText("the phone in this message is not the one listed there");
    await expect(verdict(page)).toBeFocused();
    await expect(verdict(page)).toBeInViewport();
    await expect(page.locator("#result .example-tag")).toBeVisible();
    // The two phone numbers can be compared at a glance.
    const phone = page.locator(".claim", { hasText: "Phone, email or website" });
    await expect(phone.locator(".said")).toContainText("98765 43210");
    await expect(phone.locator(".found")).toContainText("99900 00201");
    await expect(phone).toContainText("Does not prove:");
    await phone.getByText("Evidence and limits").click();
    await expect(phone.getByText("Limits:")).toBeVisible();
    await expect(page.getByText("What we did not check")).toBeVisible();
    await expect(page.locator(".footer").getByText("Early prototype, not refined. Not legal or investment advice.")).toBeVisible();
  });

  test("second example: the listed share matches, the sample register never does", async ({ page }) => {
    await page.getByRole("button", { name: "Run example: A tip with a real NSE share" }).click();
    await expect(verdict(page)).toHaveText("Can't confirm");
    const claims = page.locator(".claim");
    await expect(claims.filter({ hasText: "SEBI registration number" }).locator(".outcome")).toHaveText("Can't confirm");
    const share = claims.filter({ hasText: "Share named in the message" });
    if (!process.env.BASE_URL) await expect(share.locator(".outcome")).toHaveText("Records match"); // a live site's list may be too old to say so
    await expect(share.locator(".outcome")).toHaveText(/Records match|Can't confirm/);
  });

  test("third example: nothing to look up, and what to do instead", async ({ page }) => {
    await page.getByRole("button", { name: "Run example: A tip we can't confirm" }).click();
    await expect(verdict(page)).toHaveText("Warning signs in the wording");
    await expect(page.getByText("There was nothing in it we can look up.")).toBeVisible();
    await expect(page.locator(".next")).toContainText("Ask the sender for their SEBI registration number.");
  });

  test("a result where everything matches still says it is no guarantee", async ({ page }) => {
    await answerWith(page, "real and fresh lists can match");
    await check(page, "Asha Rao Advisory INA990000101, 9990000101, NSE: INFY");
    await expect(verdict(page)).toHaveText("Records match");
    await expect(page.locator(".verdict .safety-line")).toHaveText("Records match is not a safety guarantee.");
    await expect(page.locator(".claim .safety-line")).toHaveCount(3);
    await expect(page.locator(".next")).toContainText("not the one in the message");
  });

  test("every marked phrase in the message leads to its result", async ({ page }) => {
    await check(page, TIP);
    await expect(verdict(page)).toHaveText("Warning signs in the wording");
    const marks = page.locator(".mark");
    await expect(marks.first()).toBeVisible();
    await marks.filter({ hasText: "INFY" }).click();
    await expect(page.locator(".claim h4:focus")).toHaveText("Share named in the message");
    await marks.filter({ hasText: "rahul.k77@okbank" }).click();
    await expect(page.locator("#upi-title")).toBeFocused();
    await expect(page.locator("#upi")).toContainText("rahul.k77@okbank");
  });

  test("scam wording: a red block with reasons, marks that lead to it, and the headline", async ({ page }) => {
    await check(page, "Guaranteed 300% returns in 15 days, join our VIP Telegram, pay to upi scamtips@okaxis");
    await expect(verdict(page)).toHaveText("Warning signs in the wording");
    const block = page.locator(".wording");
    await expect(block.getByRole("heading", { name: "Warning signs in the wording (4)" })).toBeVisible();
    await expect(block.locator("li")).toHaveCount(4);
    await expect(block).toContainText("Nobody can guarantee a return");
    await page.locator(".mark", { hasText: "Guaranteed 300% returns" }).click();
    await expect(block.locator("li").first().locator("h4")).toBeFocused();
    await expect(page.locator(".mark", { hasText: "scamtips@okaxis" })).toBeVisible();
  });

  test("scam wording in Hindi", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("asli-lang", "hi"));
    await openLive(page);
    await page.locator("textarea").fill("इस महीने 40% पक्का मुनाफ़ा, VIP ग्रुप में अभी जुड़ें");
    await page.locator("form.dock button[type=submit]").click();
    await expect(page.locator(".wording")).toContainText("मुनाफ़े की गारंटी कोई नहीं दे सकता");
    await expect(page.locator(".mark").filter({ hasText: "VIP ग्रुप" })).toBeVisible();
  });

  for (const lang of ["en", "hi"] as const) test(`a real share in a scam tip never looks like a match: page, seal, copy, saved check, ${lang}`, async ({ page, context }) => {
    const say = lang === "en"
      ? { head: "Warning signs in the wording", real: "The share is real, but that doesn't make this offer safe.", match: "Records match" }
      : { head: "संदेश की भाषा में चेतावनी के संकेत", real: "शेयर असली है, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।", match: "रिकॉर्ड मेल खाते हैं" };
    const green = "rgb(0, 90, 120)";
    const painted = (root: string) => page.locator(`${root}, ${root} *`).evaluateAll((all, green) => all.filter((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.borderTopColor].includes(green); }).map((e) => e.className), green);
    await page.addInitScript((l) => localStorage.setItem("asli-lang", l), lang);
    await openLive(page);
    // The control: the same share without the promise does lead with a match, in its colour.
    await page.locator("textarea").fill("buy INFY");
    await page.locator("form.dock button[type=submit]").click();
    await expect(verdict(page)).toHaveText(say.match);
    expect((await painted("#result")).length).toBeGreaterThan(0);

    await page.locator("textarea").fill("Guaranteed returns, buy INFY");
    await page.locator(".consent input").check();
    await page.locator("form.dock button[type=submit]").click();
    await expect(verdict(page)).toHaveText(say.head);
    await expect(page.locator(".verdict-summary")).toHaveText(say.real);
    await expect(page.locator(".verdict")).not.toContainText(say.match);
    await expect(page.locator("#result")).toHaveClass(/tone-warning/);
    expect(await painted("#result")).toEqual([]);

    const codes = page.locator(".token-row code"), id = (await codes.nth(0).textContent())!, token = (await codes.nth(1).textContent())!;
    await page.locator(".saved-ways button").first().click(); // remember on this device
    await page.goto("/saved");
    const row = page.locator(".device li").first();
    await expect(row).toHaveClass(/tone-warning/);
    await expect(row).toContainText(say.head);
    await row.locator("button").first().click();
    await expect(page.locator("#found-title")).toHaveText(say.head);
    await expect(page.locator(".saved-result .safety-line")).toHaveText(say.real);
    expect(await painted(".saved-result")).toEqual([]);
    expect((await context.request.delete(`/v1/checks/${id}`, { headers: { "x-access-token": token } })).status()).toBe(200);
  });

  test("shares named without a prefix are found", async ({ page }) => {
    await check(page, "Buy INFY and TCS now");
    await expect(page.locator(".claim")).toHaveCount(2);
    await expect(page.locator(".mark")).toHaveText([/INFY/, /TCS/]);
    await expect(page.locator(".wording")).toHaveCount(0);
  });

  test("code in a message stays text", async ({ page }) => {
    page.on("dialog", () => { throw new Error("a script in the message ran"); });
    const text = 'INA990000101 <img src="x" onerror="alert(1)"> <a href="https://evil.example">join</a> javascript:alert(1)';
    await check(page, text);
    await expect(page.locator(".reading-text")).toContainText('<img src="x" onerror="alert(1)">');
    await expect(page.locator('#result img[src="x"], #result a[href*="evil"]')).toHaveCount(0);
  });

  test("the result can be copied, saved as a picture and printed, without helping the sender", async ({ page, context }) => {
    if (test.info().project.use.baseURL!.startsWith("http://127")) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await check(page, TIP);
    await page.getByRole("button", { name: "Copy the result" }).click();
    await expect(page.getByText("Copied. Paste it in a chat.")).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("Warning signs in the wording.");
    expect(copied).toContain(new URL(page.url()).origin);
    for (const secret of ["98765", "bestprofit", "rahul.k77", "Dear member"]) expect(copied).not.toContain(secret);

    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as image" }).click()]);
    expect(file.suggestedFilename()).toMatch(/^asli-.*\.png$/);
    const image = readFileSync(await file.path());
    expect(image.subarray(1, 4).toString()).toBe("PNG");
    expect(image.readUInt32BE(16)).toBeGreaterThanOrEqual(1080); // wide enough to read on a phone
    await expect(page.getByText("Saved. Look in your downloads.")).toBeVisible();

    await page.evaluate(() => { window.print = () => { dispatchEvent(new Event("beforeprint")); (window as never as { open: number }).open = document.querySelectorAll("#result details[open]").length; dispatchEvent(new Event("afterprint")); }; });
    await page.getByRole("button", { name: "Print" }).click();
    expect(await page.evaluate(() => (window as never as { open: number }).open)).toBe(await page.locator("#result details").count());
    await expect(page.locator("#result details[open]")).toHaveCount(0);
  });
});

test.describe("when something goes wrong", () => {
  test("nothing pasted, or far too much", async ({ page }) => {
    await page.goto(HOME);
    await submit(page).click();
    await expect(page.getByText("Paste the message you were sent first.")).toBeVisible();
    await expect(page.locator("textarea")).toBeFocused();
    await page.locator("textarea").fill("x".repeat(4001));
    await expect(page.getByText("That's over 4,000 characters.")).toBeVisible();
    await submit(page).click({ force: true }); // it says it is disabled, and keeps its place in the tab order
    await expect(page.locator("textarea")).toBeFocused();
    await expect(page.locator("#result")).toHaveCount(0);
    await check(page, BAD_TIP);
    await expect(verdict(page)).toHaveText("Warning sign");
  });

  test("the server fails: the message stays and trying again works", async ({ page }) => {
    await page.goto(HOME);
    await page.route("**/v1/check", (r) => r.fulfill(failure(500)));
    await page.locator("textarea").fill(BAD_TIP);
    await submit(page).click();
    await expect(page.getByText("Reference: abc123")).toBeVisible();
    await expect(page.locator("textarea")).toHaveValue(BAD_TIP);
    await page.unroute("**/v1/check");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(verdict(page)).toHaveText("Warning sign");
  });

  test("no connection to the server, then none at all, then back", async ({ page, context }) => {
    await page.goto(HOME);
    await page.route("**/v1/check", (r) => r.abort("connectionrefused"));
    await page.locator("textarea").fill(BAD_TIP);
    await submit(page).click();
    await expect(page.getByText("Can't reach the checking service.")).toBeVisible();
    await page.unroute("**/v1/check");
    await context.setOffline(true);
    await expect(page.getByText("You're offline.")).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText("You're offline.")).toHaveCount(0);
    await submit(page).click();
    await expect(verdict(page)).toHaveText("Warning sign");
  });

  test("a slow answer can be cancelled, and the message stays", async ({ page }) => {
    await page.goto(HOME);
    await page.route("**/v1/check", async (r) => { await new Promise((k) => setTimeout(k, 20_000)); await r.abort().catch(() => {}); });
    await page.locator("textarea").fill(BAD_TIP);
    await submit(page).click();
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.locator("#submit-reason")).toHaveText("Still working. Your connection may be slow.", { timeout: 6000 });
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(submit(page)).toBeEnabled();
    await expect(page.locator("textarea")).toHaveValue(BAD_TIP);
    await expect(page.locator(".dock .notice")).toHaveCount(0);
  });

  test("too many checks: a countdown from the server's own number, not read out every second", async ({ page }) => {
    await openLive(page);
    await page.locator("textarea").fill(BAD_TIP);
    const limited = page.waitForResponse((r) => r.url().endsWith("/v1/check") && r.status() === 429);
    void limited.catch(() => {});
    let done = false;
    void limited.then(() => { done = true; });
    for (let i = 0; i < 45 && !done; i++) {
      const answer = page.waitForResponse("**/v1/check");
      await page.locator("form.dock").evaluate((f: HTMLFormElement) => f.requestSubmit());
      await answer;
      await expect(submit(page)).toHaveText("Check this tip");
    }
    const wait = Number((await limited).headers()["retry-after"]);
    expect(wait).toBeGreaterThan(0);
    const notice = page.locator(".dock .notice");
    await expect(notice).toContainText("You've checked a lot in a short time.");
    const seconds = Number(/Try again in (\d+) seconds/.exec((await notice.locator("[aria-hidden=true].tnum").textContent())!)![1]);
    expect(seconds).toBeLessThanOrEqual(wait);
    expect(seconds).toBeGreaterThan(wait - 5);
    await expect(submit(page)).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("textarea")).toHaveValue(BAD_TIP);
  });

  test("clipboard: blocked, empty, and full", async ({ page }) => {
    await page.goto(HOME);
    const clipboard = (answer: string | null) => page.evaluate((t) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { readText: () => (t === null ? Promise.reject(new DOMException("denied", "NotAllowedError")) : Promise.resolve(t)) } }), answer);
    const paste = page.getByRole("button", { name: "Paste from clipboard" });
    await clipboard(null);
    await paste.click();
    await expect(page.getByText("Your browser blocked reading the clipboard.")).toBeVisible();
    await clipboard("  ");
    await paste.click();
    await expect(page.getByText("There's no text on your clipboard.")).toBeVisible();
    await clipboard(BAD_TIP);
    await paste.click();
    await expect(page.locator("textarea")).toHaveValue(BAD_TIP);
    await expect(page.locator(".dock .notice")).toHaveCount(0);
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(page.locator("textarea")).toHaveValue("");
  });
});

test.describe("screenshots", () => {
  test("a server that can't read them says so before anything is chosen", async ({ page }) => {
    await page.goto(HOME);
    await page.getByRole("radio", { name: "Use a screenshot" }).click();
    await expect(page.getByText("This site can't read screenshots yet. Your phone can.")).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Paste text instead" }).click();
    await expect(page.locator("textarea")).toBeFocused();
  });

  test("wrong type, too large, then a good one", async ({ page }) => {
    await canReadImages(page);
    await page.goto(HOME);
    await page.getByRole("radio", { name: "Use a screenshot" }).click();
    const file = page.locator('input[type="file"]');
    await file.setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
    await expect(page.getByText("That file isn't a PNG, JPG or WebP.")).toBeVisible();
    await file.setInputFiles(png(5 * 1024 * 1024 + 1));
    await expect(page.getByText("That file is over 5 MB.")).toBeVisible();
    await file.setInputFiles(png());
    await expect(page.getByAltText("Screenshot you chose")).toBeVisible();
    await expect(page.locator(".dock .notice")).toHaveCount(0);
    await page.getByRole("button", { name: "Remove" }).click();
    await submit(page).click();
    await expect(page.getByText("Choose a screenshot first.")).toBeVisible();
  });

  test("reading is switched off on the way: paste instead", async ({ page }) => {
    await canReadImages(page);
    await page.route("**/v1/check/image", (r) => r.fulfill(failure(503)));
    await page.goto(HOME);
    await page.getByRole("radio", { name: "Use a screenshot" }).click();
    await page.locator('input[type="file"]').setInputFiles(png());
    await submit(page).click();
    await expect(page.getByText("Reading screenshots is switched off right now.")).toBeVisible();
    await page.getByRole("button", { name: "Paste text instead" }).click();
    await expect(page.locator("textarea")).toBeFocused();
  });
});
