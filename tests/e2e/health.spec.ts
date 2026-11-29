import { expect, test } from "@playwright/test";

import packageJson from "../../package.json" with { type: "json" };

// The health check against the production build (docs/DEPLOY.md, "Health-Check
// und Uptime"). Plain requests, so the desktop project runs them alone.

test.beforeEach(() =>
  test.skip(
    test.info().project.name !== "desktop",
    "requests only, desktop runs them",
  ),
);

test("GET /api/health answers per request and uncached", async ({
  request,
}) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  expect(res.headers()["cache-control"]).toBe("no-store");
  // The build has no Strava keys and no APP_VERSION.
  expect(await res.json()).toEqual({
    status: "ok",
    version: process.env.APP_VERSION || packageJson.version,
    strava: { configured: false, cacheAgeHours: null },
  });
});
