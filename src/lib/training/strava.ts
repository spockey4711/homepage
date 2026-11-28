import { demoSummary } from "./demo.ts";
import {
  type Sport,
  SPORTS,
  type TrainingSource,
  type TrainingSummary,
} from "./source.ts";
import { PAUSED_SPORTS, sportOf } from "./sports.ts";
import type { Activity } from "../strava/activity.ts";
import { readCache } from "../strava/cache.ts";

// The Strava source: reads the activity cache the sync writes
// (DATA_DIR/activities.json, docs/STRAVA.md) and turns it into what the
// system monitor and the menu bar show. Never calls Strava itself.
//
// What leaves the server (docs/research/07-technik.md, "Datenschutz"): sport,
// load, distance and moving time of the last session, its day and a coarse
// time of day. No heart rate, no relative effort, no activity name, no exact
// start time, no place. Private activities count like any other, only ever in
// this summary (Yannik's decision of 28.11.2026, docs/STRAVA.md).
//
// Relative .ts imports like src/lib/strava: scripts/strava.mts runs this on
// plain Node to print what the monitor will show.

/** The zone "today" is counted in: Yannik lives in Cologne. */
export const HOME_ZONE = "Europe/Berlin";

/**
 * Minutes of training in seven days that count as 100 % load. A plain,
 * tunable yardstick (docs/OFFENE-PUNKTE.md), not a physiological model.
 */
export const WEEK_REFERENCE_MINUTES = 360;

/**
 * Minutes of training on one day that reach the top of the graph. A plain,
 * tunable yardstick like the weekly one (docs/OFFENE-PUNKTE.md).
 */
export const DAY_REFERENCE_MINUTES = 120;

/** Days the load graph shows, one value per calendar day, today last. */
export const GRAPH_DAYS = 14;

const WINDOW_DAYS = 7;

/** The calendar day of `instant` in `zone`, YYYY-MM-DD. */
export function localDay(instant: Date, zone: string = HOME_ZONE): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

// Day arithmetic on YYYY-MM-DD strings goes through UTC midnight, where a
// day is always 86 400 s; no zone, no DST.
function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

function partOfDay(hour: number): string {
  if (hour < 11) return "Morgen";
  if (hour < 14) return "Mittag";
  if (hour < 18) return "Nachmittag";
  return "Abend";
}

/**
 * When a session started, as coarse as the monitor may say it: "heute
 * Morgen", "gestern Abend", "vorgestern", "vor 4 Tagen", "vor 2 Wochen".
 */
export function relativeWhen(startedAtLocal: string, today: string): string {
  const days = daysBetween(startedAtLocal.slice(0, 10), today);
  const part = partOfDay(Number(startedAtLocal.slice(11, 13)));
  if (days <= 0) return `heute ${part}`;
  if (days === 1) return `gestern ${part}`;
  if (days === 2) return "vorgestern";
  if (days < 7) return `vor ${days} Tagen`;
  if (days < 14) return "vor einer Woche";
  if (days < 60) return `vor ${Math.floor(days / 7)} Wochen`;
  return `vor ${Math.floor(days / 30)} Monaten`;
}

const kilometres = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const metres = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** Moving time as a stopwatch reads it: "42:10", "1:05:12". */
function clock(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Moving time in words: "45 min", "1 h 20 min", "2 h". */
function duration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** The visible line of the last session, e.g. "8,4 km in 42:10" or "1 h 5 min". */
export function describeSession(
  activity: Pick<Activity, "distance" | "movingTime">,
  sport: Sport,
): string {
  if (sport === "laufen" && activity.distance > 0) {
    return `${kilometres.format(activity.distance / 1000)} km in ${clock(activity.movingTime)}`;
  }
  if (sport === "schwimmen" && activity.distance > 0) {
    return `${metres.format(activity.distance)} m in ${clock(activity.movingTime)}`;
  }
  return duration(activity.movingTime);
}

interface Counted {
  readonly activity: Activity;
  readonly sport: Sport;
  readonly day: string;
}

/** Load in percent for `minutes` against `reference` minutes, 0..100. */
function percent(minutes: number, reference: number): number {
  return Math.min(100, Math.round((minutes / reference) * 100));
}

/**
 * The monitor's numbers from the cached activities: the seven-day load, the
 * load of each of the last GRAPH_DAYS days, the load per sport (shares of the same yardstick, so
 * they add up to the total) and the last session.
 */
export function summarizeTraining(
  activities: readonly Activity[],
  now: Date,
  zone: string = HOME_ZONE,
): TrainingSummary {
  const today = localDay(now, zone);
  const counted: Counted[] = activities
    .flatMap((activity) => {
      const sport = sportOf(activity);
      return sport && !PAUSED_SPORTS.has(sport)
        ? [{ activity, sport, day: activity.startedAtLocal.slice(0, 10) }]
        : [];
    })
    .sort((a, b) => b.activity.startedAt.localeCompare(a.activity.startedAt));

  /** Minutes from `start` to `end` (both included), optionally of one sport. */
  function minutesBetween(start: string, end: string, sport?: Sport): number {
    return counted
      .filter(
        (c) => c.day >= start && c.day <= end && (!sport || c.sport === sport),
      )
      .reduce((total, c) => total + c.activity.movingTime / 60, 0);
  }
  const weekStart = addDays(today, -(WINDOW_DAYS - 1));

  const daily = Array.from({ length: GRAPH_DAYS }, (_, i) => {
    const day = addDays(today, i - GRAPH_DAYS + 1);
    return percent(minutesBetween(day, day), DAY_REFERENCE_MINUTES);
  });
  const active = SPORTS.filter((s) => !PAUSED_SPORTS.has(s))
    .map((sport) => ({
      sport,
      load:
        Math.round(
          Math.min(
            1,
            minutesBetween(weekStart, today, sport) / WEEK_REFERENCE_MINUTES,
          ) * 100,
        ) / 100,
      paused: false,
    }))
    .sort((a, b) => b.load - a.load);
  const paused = SPORTS.filter((s) => PAUSED_SPORTS.has(s)).map((sport) => ({
    sport,
    load: 0,
    paused: true,
  }));

  const latest = counted[0];
  return {
    total: percent(minutesBetween(weekStart, today), WEEK_REFERENCE_MINUTES),
    daily,
    sports: [...active, ...paused],
    last: latest
      ? {
          sport: latest.sport,
          summary: describeSession(latest.activity, latest.sport),
          when: relativeWhen(latest.activity.startedAtLocal, today),
        }
      : null,
    isDemo: false,
  };
}

/**
 * The training source on top of the sync's cache. Without a cache (no sync
 * has run yet) or with one it cannot read, it shows the demo data, which the
 * UI marks as such.
 */
export function stravaTrainingSource(
  dataDir: string,
  now: () => Date = () => new Date(),
): TrainingSource {
  return {
    async getSummary() {
      let cache;
      try {
        cache = await readCache(dataDir);
      } catch (error) {
        console.error("Strava cache unreadable, showing demo data", error);
        return demoSummary;
      }
      if (cache.syncedAt === null && cache.activities.length === 0) {
        return demoSummary;
      }
      return summarizeTraining(cache.activities, now());
    },
  };
}
