import type { Page } from "@playwright/test";
import { BAD_TIP, HOME, check, expect, failure, test } from "./base";

/** Checks a tip with "Save this check" ticked, and returns the two codes. */
async function save(page: Page) {
  await page.goto(HOME);
  await page.getByText("Save this check for 30 days").click();
  await check(page, BAD_TIP);
  await expect(page.getByText("Saved for 30 days")).toBeVisible();
  const codes = page.locator(".token-row code");
  return { id: (await codes.nth(0).textContent())!, token: (await codes.nth(1).textContent())! };
}
const lookUp = async (page: Page, id: string, token: string) => {
  await page.getByLabel("Check ID").fill(id);
  await page.getByLabel("Access token", { exact: true }).fill(token);
  await page.getByRole("button", { name: "Look up" }).click();
};

test("save, open, delete; then it is really gone", async ({ page }) => {
  const { id, token } = await save(page);
  // The token is shown once, so nothing moves on until the person has it.
  await page.getByRole("button", { name: "Check another tip" }).click();
  await expect(page.getByText(/Tick "I have saved this"/)).toBeVisible();
  await expect(page.locator("#saved-keep")).toBeFocused();
  await page.locator("#saved-keep").check();
  await page.getByRole("button", { name: "Check another tip" }).click();
  await expect(page.locator("#result")).toHaveCount(0);
  await expect(page.locator("textarea")).toHaveValue("");

  // It was never written anywhere on this device, nor put in the address.
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  expect(kept).not.toContain(token);
  expect(kept).not.toContain(id);

  await page.goto("/saved");
  await lookUp(page, id, "not-the-token");
  await expect(page.getByText("We couldn't find that check.")).toBeVisible();
  await lookUp(page, id, token);
  await expect(page.getByRole("heading", { name: "Warning sign" })).toBeFocused();
  await expect(page.locator(".saved-result")).toContainText("INH990000202");
  expect(page.url()).not.toContain(token);

  await page.getByRole("button", { name: "Delete this check" }).click();
  await expect(page.getByRole("button", { name: "Keep it" })).toBeFocused();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page.getByText("Deleted. It's gone from our server.")).toBeVisible();
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText("We couldn't find that check.")).toBeVisible();
});

test("remembered on this device: open it later, then forget it", async ({ page }) => {
  await save(page);
  await page.getByRole("button", { name: "Remember on this device" }).click();
  await expect(page.getByText("Remembered. Open it any time from Saved check.")).toBeVisible();
  await page.goto("/saved");
  await page.getByRole("button", { name: /^Open: Warning sign/ }).click();
  await expect(page.getByRole("heading", { name: "Warning sign" })).toBeVisible();
  await page.getByRole("button", { name: /^Forget: Warning sign/ }).click();
  await expect(page.getByText("Nothing yet.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("asli_saved_history") ?? "[]")).toBe("[]");
});

test("the download holds both codes", async ({ page }) => {
  const { id, token } = await save(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download as .txt" }).click()]);
  const text = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  expect(text).toContain(id);
  expect(text).toContain(token);
});

test("a delete that fails is not reported as done", async ({ page }) => {
  await save(page);
  await page.route("**/v1/checks/**", (r) => (r.request().method() === "DELETE" ? r.fulfill(failure(500)) : r.continue()));
  await page.getByRole("button", { name: "Delete this saved check" }).click();
  await expect(page.getByText(/The check was not deleted/)).toBeVisible();
  await expect(page.getByText("Saved for 30 days")).toBeVisible();
  await page.unroute("**/v1/checks/**");
  await page.getByRole("button", { name: "Delete this saved check" }).click();
  await expect(page.getByText("Saved check deleted")).toBeVisible();
});

test("a result that couldn't be saved says so and is still shown", async ({ page }) => {
  await page.route("**/v1/check", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), stored: null, save_failed: true } }); });
  await page.goto(HOME);
  await page.getByText("Save this check for 30 days").click();
  await check(page, BAD_TIP);
  await expect(page.getByText("This check wasn't saved.")).toBeVisible();
  await expect(page.locator(".claim").first()).toBeVisible();
});

test("wrong input on the Saved page is explained at the field", async ({ page }) => {
  await page.goto("/saved");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText(/That doesn't look like a check ID/)).toBeVisible();
  await expect(page.getByLabel("Check ID")).toBeFocused();
  await page.getByLabel("Check ID").fill("1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText("Paste the access token you saved with the check.")).toBeVisible();
  await expect(page.getByLabel("Access token", { exact: true })).toBeFocused();
});
