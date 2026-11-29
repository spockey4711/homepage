import packageJson from "../../package.json";
import { type ActivityCache, readCache } from "./strava/cache.ts";
import { dataDir, stravaConfigured } from "./strava/env.ts";

// What GET /api/health reports (docs/DEPLOY.md, "Health-Check und Uptime"):
// the app runs, which build it is, and whether the Strava cache is fresh.
// Public, so it says no more than the page already does: no secrets, no
// activity details, the last activity only as its day (docs/STRAVA.md,
// "Datenschutz", allows the day, never the exact start time).

/**
 * The host cron syncs every 6 hours (docs/STRAVA.md); a cache older than two
 * missed runs plus margin means the sync is broken.
 */
export const STALE_AFTER_HOURS = 13;

export type HealthStatus = "ok" | "degraded";

export interface HealthReport {
  /** "ok" while the app runs; "degraded" when Strava is set up but its cache is missing or stale. */
  status: HealthStatus;
  /** The image tag the container runs (sha-<7>), else the package version. */
  version: string;
  strava: {
    /** The Strava app keys are set; without them the site shows demo data. */
    configured: boolean;
    /** Hours since the last completed sync, one decimal; null without a sync or keys. */
    cacheAgeHours: number | null;
    /** Local day (YYYY-MM-DD) of the newest cached activity, when there is one. */
    lastActivityAt?: string;
  };
}

/** The image tag compose.yaml passes in, else the version in package.json. */
export function appVersion(): string {
  return process.env.APP_VERSION || packageJson.version;
}

/**
 * The report for a given state. `cache` is null when the cache file could not
 * be read; a missing file reads as the empty cache.
 */
export function assessHealth({
  version,
  configured,
  cache,
  now,
}: {
  version: string;
  configured: boolean;
  cache: ActivityCache | null;
  now: Date;
}): HealthReport {
  if (!configured) {
    return {
      status: "ok",
      version,
      strava: { configured, cacheAgeHours: null },
    };
  }
  const syncedAt = cache?.syncedAt ? Date.parse(cache.syncedAt) : NaN;
  const cacheAgeHours = Number.isNaN(syncedAt)
    ? null
    : Math.max(0, Math.round((now.getTime() - syncedAt) / 360_000) / 10);
  const fresh = cacheAgeHours !== null && cacheAgeHours <= STALE_AFTER_HOURS;
  const newest = cache?.activities[0];
  return {
    status: fresh ? "ok" : "degraded",
    version,
    strava: {
      configured,
      cacheAgeHours,
      ...(newest && { lastActivityAt: newest.startedAtLocal.slice(0, 10) }),
    },
  };
}

/** The report for this process: its environment and the cache on DATA_DIR. */
export async function checkHealth(now = new Date()): Promise<HealthReport> {
  const configured = stravaConfigured();
  let cache: ActivityCache | null = null;
  if (configured) {
    try {
      cache = await readCache(dataDir());
    } catch (error) {
      console.error("Strava cache unreadable", error);
    }
  }
  return assessHealth({ version: appVersion(), configured, cache, now });
}
