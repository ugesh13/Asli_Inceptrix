import { defineConfig } from "@playwright/test";

// Uses the system Chrome (no browser download needed). Needs the backend on :8000 and `npm run preview` on :5173.
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    launchOptions: {
      executablePath:
        process.env.CHROME_PATH ??
        (process.platform === "win32"
          ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
          : "/usr/bin/google-chrome"),
      // Windows: the real graphics chip, so the 3D is tested as people see it. Elsewhere (CI): software.
      args: process.platform === "win32"
        ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"]
        : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
});
