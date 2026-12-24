import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

/*
 * Tests the built site the way FastAPI serves it, security headers included. They start their own server on
 * port 8010 with a throwaway database, so your own server, saved checks and rate limit are left alone.
 * BASE_URL=http://127.0.0.1:8787 runs them against a site that is already up instead.
 */
const windows = process.platform === "win32";
const database = join(tmpdir(), "asli-e2e.db");
if (!process.env.TEST_WORKER_INDEX && !process.env.BASE_URL) for (const end of ["", "-wal", "-shm"]) rmSync(database + end, { force: true });
// The two real NSE rows the tests need come from the shared test cases, so the repository holds no NSE file.
const nseList = join(tmpdir(), "asli-e2e-nse.csv");
if (!process.env.TEST_WORKER_INDEX) {
  const cases = JSON.parse(readFileSync(join(import.meta.dirname, "../../asli-backend/tests/engine/cases.json"), "utf8"));
  const rows = (cases.datasets.nse_rows as Record<string, string>[]).map((r) => [r.symbol, r.company_name, r.series, r.isin, r.listing_date].join(","));
  writeFileSync(nseList, ["SYMBOL,NAME OF COMPANY,SERIES,ISIN NUMBER,DATE OF LISTING", ...rows].join("\n"));
}
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  fullyParallel: true,
  workers: 3,
  reporter: [["list"]],
  webServer: process.env.BASE_URL ? undefined : {
    command: `${windows ? ".venv\\Scripts\\python.exe" : ".venv/bin/python"} -m uvicorn app.main:app --host 127.0.0.1 --port 8010 --no-server-header --log-level warning`,
    cwd: "../../asli-backend",
    url: "http://127.0.0.1:8010/health",
    env: {
      ASLI_ENV: "test", ASLI_DATABASE_PATH: database, ASLI_LOG_LEVEL: "WARNING", ASLI_VISION_ENABLED: "false",
      ASLI_RATE_CHECK_PER_MIN: "10", ASLI_TRUST_PROXY_HEADERS: "true", // every test is its own visitor, see tests/base.ts
      ASLI_SEBI_CSV_PATH: "data/sample/sebi_register_SAMPLE.csv", ASLI_SEBI_IS_SAMPLE: "true", ASLI_SEBI_AS_OF: today,
      ASLI_NSE_CSV_PATH: nseList, ASLI_NSE_IS_SAMPLE: "false", ASLI_NSE_AS_OF: today,
    },
  },
  use: {
    baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8010",
    launchOptions: {
      executablePath: process.env.CHROME_PATH ?? (windows ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "/usr/bin/google-chrome"),
      // Windows: the real graphics chip, so the 3D is tested as people see it. Elsewhere (CI): software.
      args: windows
        ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"]
        : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
});
