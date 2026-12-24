import { readFileSync } from "node:fs";
import { test as base, expect, type Page } from "@playwright/test";

/** What the rule engine is known to answer, by the name of the case. */
const golden = JSON.parse(readFileSync(new URL("../../../asli-backend/tests/engine/golden.json", import.meta.url), "utf8")) as Record<string, object>;

/** Without the 3D, for tests that don't need it. */
export const HOME = "/?tier=c";
/** Every page, and one that doesn't exist. */
export const PAGES = ["/", "/saved", "/privacy", "/nothing-here"];
/** One of everything: number, name, shares on two exchanges, wrong phone and email, UPI ID, a promise. */
export const TIP = "Dear member, our expert Asha Rao Advisory INA990000101 has a guaranteed 40% return on NSE: INFY and BSE: 500325. Call 98765 43210 or write to vip@bestprofit.example. Pay to rahul.k77@okbank today.";
/** A cancelled registration and a share that isn't on NSE. */
export const BAD_TIP = "INH990000202 buy NSE: SMPLBANK";

const visitor = () => `10.${[0, 0, 0].map(() => 1 + Math.floor(Math.random() * 254)).join(".")}`;

export const test = base.extend<{ clean: void }>({
  // The rate limit counts per visitor, so every test comes from its own address. FastAPI reads the first header, a Worker run by wrangler dev the second.
  extraHTTPHeaders: async ({ baseURL }, use) => {
    const ip = visitor();
    await use(/\/\/(127\.0\.0\.1|localhost)/.test(baseURL!) ? { "x-forwarded-for": ip, "cf-connecting-ip": ip } : {});
  },

  /** In every test: no browser error or warning (so nothing the content policy, React or WebGL complains about), and nothing is asked of another site. */
  clean: [async ({ context, baseURL }, use) => {
    const problems: string[] = [];
    context.on("console", (m) => {
      const url = m.location().url;
      const expected = m.text().startsWith("Failed to load resource") && (/\/v1\/|\/assets\/main-/.test(url) || url.endsWith("/nothing-here"));
      if (["error", "warning"].includes(m.type()) && !expected) problems.push(`${m.type()}: ${m.text()}`);
    });
    context.on("weberror", (e) => problems.push(`page error: ${e.error().message}`));
    context.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) problems.push(`request to ${r.url()}`); });
    await use();
    expect(problems).toEqual([]);
  }, { auto: true }],
});

export { expect };

const watched = new WeakSet<Page>();
/**
 * Opens a page and waits until its code has taken over. Text, ticks and presses on buttons work before that (see "before the
 * app has loaded" in site.spec.ts), so only tests about links, keys, or the finished page need this.
 */
export async function openLive(page: Page, path = HOME) {
  if (!watched.has(page)) await page.addInitScript(() => addEventListener("asli:ready", () => { document.documentElement.dataset.live = ""; }));
  watched.add(page);
  await page.goto(path);
  await expect(page.locator("html[data-live]")).toBeAttached();
}

export const submit = (page: Page) => page.getByRole("button", { name: "Check this tip" });
export const verdict = (page: Page) => page.locator("#verdict-heading");
/** Pastes a message and checks it. */
export async function check(page: Page, text: string) {
  await page.locator("textarea").fill(text);
  await submit(page).click();
  await expect(verdict(page)).toBeFocused();
}

/** The server answers the next check with a known result, whatever its lists hold. */
export const answerWith = (page: Page, name: string) => {
  if (!golden[name]) throw new Error(`golden.json has no case "${name}"`);
  return page.route("**/v1/check", (r) => r.fulfill({ json: golden[name] }));
};

/** The server fails, the way ours does. */
export const failure = (status: number, headers: Record<string, string> = {}) => ({
  status, headers, contentType: "application/json",
  body: JSON.stringify({ error: { status, code: status === 503 ? "image_reading_unavailable" : "internal_error", message: "x", request_id: "abc123" } }),
});

/** The server says it can read screenshots. */
export const canReadImages = (page: Page) => page.route("**/v1/sources", async (r) => {
  const res = await r.fetch();
  await r.fulfill({ response: res, json: { ...(await res.json()), image_reading: true } });
});
