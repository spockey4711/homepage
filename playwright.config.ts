import { defineConfig, devices, type Project } from "@playwright/test";

import { CORE_PROJECTS, E2E_TIER } from "./tests/support/tier";

// E2E runs against the production build, so it tests what ships.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Locally several agents share one machine: a few workers keep it usable, and a
  // hanging run stops instead of grinding on. CI keeps the defaults.
  workers: process.env.CI ? undefined : Number(process.env.PW_WORKERS ?? 3),
  maxFailures: process.env.CI ? 0 : 15,
  globalTimeout: process.env.CI ? 0 : 20 * 60_000,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  // E2E_TIER=pr keeps the core projects only (tests/support/tier.ts); the full matrix
  // runs on main, at night and by hand (ci.yml).
  projects: inTier([
    {
      name: "desktop",
      metadata: { shell: "desktop" },
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    // A phone's screen is as wide as its viewport. Without `screen`, the Pixel 7 keeps
    // its 412 px screen, and Chromium picks a different srcset candidate for the
    // preload than for the image (an unused preload a real phone never shows).
    {
      name: "mobile",
      metadata: { shell: "mobile" },
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
      },
    },
    // Edge cases of the breakpoint (docs/MOBIL-FEINPLANUNG.md, section 7) and the
    // reference viewports of the desktop: only the @layout and @mobile tests run here.
    ...(
      [
        ["mobile-small", "mobile", devices["Pixel 7"], 360, 640],
        ["phone-landscape", "mobile", devices["Pixel 7 landscape"], 844, 390],
        ["tablet-portrait", "mobile", devices["Galaxy Tab S4"], 820, 1180],
        [
          "tablet-landscape",
          "desktop",
          devices["Galaxy Tab S4 landscape"],
          1180,
          820,
        ],
        ["laptop-short", "desktop", devices["Desktop Chrome"], 1366, 630],
        // Reference viewports: a small laptop and an external monitor.
        ["laptop-small", "desktop", devices["Desktop Chrome"], 1280, 720],
        ["monitor-fhd", "desktop", devices["Desktop Chrome"], 1920, 1080],
      ] as const
    ).map(([name, shell, device, width, height]) => ({
      name,
      metadata: { shell },
      grep: /@layout|@mobile/,
      use: {
        ...device,
        viewport: { width, height },
        screen: { width, height },
      },
    })),
    // Safari on an iPhone: search field, keyboard inset, no zoom (task 6). One worker:
    // WebKit's frames lag far behind under parallel load, which breaks the loading
    // screen's timing tests.
    {
      name: "mobile-webkit",
      metadata: { shell: "mobile" },
      workers: 1,
      grep: /@layout|@mobile/,
      use: { ...devices["iPhone 15"] },
    },
    // Firefox and Safari on the desktop (X8): the @layout checks at 1440 x 900 and a
    // smoke test of the OS (@browsers: every day phase, windows, dock, case study,
    // keyboard). The rest of the suite stays on Chromium, which keeps CI short.
    // CI runs them in an E2E job of their own (ci.yml), so its shards skip them;
    // locally `pnpm test:e2e` runs them with the rest.
    // WebKit with one worker, as mobile-webkit: under parallel load its frames lag.
    ...(
      [
        ["desktop-firefox", devices["Desktop Firefox"], undefined],
        ["desktop-webkit", devices["Desktop Safari"], 1],
      ] as const
    ).map(([name, device, workers]) => ({
      name,
      metadata: { shell: "desktop" },
      workers,
      default: !process.env.CI,
      grep: /@layout|@browsers/,
      use: { ...device, viewport: { width: 1440, height: 900 } },
    })),
  ]),
  webServer: {
    command: `pnpm exec next start -p ${PORT} -H 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

function inTier(projects: Project[]): Project[] {
  if (E2E_TIER === "full") return projects;
  return projects.filter((p) => CORE_PROJECTS.includes(p.name ?? ""));
}
