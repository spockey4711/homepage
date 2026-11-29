// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/health/route";
import {
  appVersion,
  assessHealth,
  checkHealth,
  STALE_AFTER_HOURS,
} from "@/lib/health";
import { type ActivityCache, emptyCache } from "@/lib/strava/cache";

import packageJson from "../../package.json";
import { ride as activity } from "./strava/fixtures";

vi.mock("next/server", () => ({ connection: async () => {} }));

const NOW = new Date("2026-11-29T12:00:00Z");

function syncedHoursAgo(hours: number): ActivityCache {
  return {
    ...emptyCache,
    syncedAt: new Date(NOW.getTime() - hours * 3_600_000).toISOString(),
    activities: [activity],
  };
}

function assess(configured: boolean, cache: ActivityCache | null) {
  return assessHealth({ version: "sha-1234567", configured, cache, now: NOW });
}

describe("assessHealth", () => {
  it("is ok without Strava keys and reads nothing of the cache", () => {
    expect(assess(false, syncedHoursAgo(100))).toEqual({
      status: "ok",
      version: "sha-1234567",
      strava: { configured: false, cacheAgeHours: null },
    });
  });

  it("is ok with a fresh cache and gives the last activity as a day only", () => {
    expect(assess(true, syncedHoursAgo(5.94))).toEqual({
      status: "ok",
      version: "sha-1234567",
      strava: {
        configured: true,
        cacheAgeHours: 5.9,
        lastActivityAt: activity.startedAtLocal.slice(0, 10),
      },
    });
  });

  it("is still ok right at the limit", () => {
    expect(assess(true, syncedHoursAgo(STALE_AFTER_HOURS)).status).toBe("ok");
  });

  it("is degraded with a cache older than the limit", () => {
    const report = assess(true, syncedHoursAgo(STALE_AFTER_HOURS + 0.5));
    expect(report.status).toBe("degraded");
    expect(report.strava.cacheAgeHours).toBe(13.5);
  });

  it("is degraded without a sync yet or with an unreadable cache", () => {
    expect(assess(true, emptyCache)).toEqual({
      status: "degraded",
      version: "sha-1234567",
      strava: { configured: true, cacheAgeHours: null },
    });
    expect(assess(true, null).status).toBe("degraded");
  });

  it("never reports a negative age when the clocks disagree", () => {
    expect(assess(true, syncedHoursAgo(-0.2)).strava.cacheAgeHours).toBe(0);
  });
});

describe("checkHealth and GET /api/health", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "health-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("STRAVA_CLIENT_ID", "");
    vi.stubEnv("STRAVA_CLIENT_SECRET", "");
    vi.stubEnv("APP_VERSION", "");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  function configure() {
    vi.stubEnv("STRAVA_CLIENT_ID", "42");
    vi.stubEnv("STRAVA_CLIENT_SECRET", "s3cret");
  }

  it("reports the image tag, else the package version", () => {
    expect(appVersion()).toBe(packageJson.version);
    vi.stubEnv("APP_VERSION", "sha-abcdef1");
    expect(appVersion()).toBe("sha-abcdef1");
  });

  it("reads the cache on DATA_DIR once the keys are set", async () => {
    configure();
    expect((await checkHealth(NOW)).status).toBe("degraded");
    await writeFile(
      join(dir, "activities.json"),
      JSON.stringify(syncedHoursAgo(2)),
    );
    expect((await checkHealth(NOW)).strava).toMatchObject({
      configured: true,
      cacheAgeHours: 2,
    });
  });

  it("counts an unreadable cache as degraded instead of failing", async () => {
    configure();
    await writeFile(join(dir, "activities.json"), "{ not json");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await checkHealth(NOW)).status).toBe("degraded");
    error.mockRestore();
  });

  it("answers 200 with no-store and no secrets, also when degraded", async () => {
    configure();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ status: "degraded" });
    expect(body).not.toContain("s3cret");
    expect(body).not.toContain(dir);
  });
});
