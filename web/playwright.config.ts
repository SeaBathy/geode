import { defineConfig, devices } from "@playwright/test";
// Tests run against the finished build, served from a subfolder as it would be on GitHub Pages.
const port = process.env.PORT ?? "4173", url = `http://localhost:${port}/geode/`;
export default defineConfig({
  testDir: "test", workers: +(process.env.WORKERS ?? 2), timeout: 90_000, reporter: "list",
  use: { baseURL: url, trace: "off", launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } },
  webServer: { command: `npx vite preview --port ${port} --strictPort --base /geode/`, url, reuseExistingServer: false },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { ...devices["Pixel 7"] }, testIgnore: /rules/ },
    // Safari's engine, for iPhones. Run with: npm test -- --project iphone (needs: npx playwright install webkit)
    ...(process.argv.join(" ").includes("iphone") || process.env.GEODE_IPHONE ? [{ name: "iphone", use: { ...devices["iPhone 15"], launchOptions: {} }, testIgnore: /rules/ }] : []),
  ],
});
