// Writes an example activity cache (src/lib/strava/cache.ts, version 1) into
// the directory given as the only argument: one public run of 54 minutes two
// hours ago and one private gym session of 36 minutes yesterday. Relative to
// now, so the monitor reads them as "heute" and "gestern" whenever it runs.
//
// What the monitor must show from it (src/lib/training/strava.ts):
// 90 minutes in 7 days of 360 = 25 % load, last session "Laufen, 9,0 km in 54:00".
// The private session counts in the total, never on its own.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("usage: write-training-cache.mjs <data dir>");

/** The wall-clock time in Cologne, ISO 8601 without a zone, as Strava sends it. */
function cologne(instant) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "medium",
  })
    .format(instant)
    .replace(" ", "T");
}

function activity(id, sport, ago, movingTime, distance, isPrivate) {
  const start = new Date(Date.now() - ago);
  return {
    id,
    athleteId: 4711,
    name: isPrivate ? "Private session" : "Example run",
    sport,
    startedAt: start.toISOString().replace(/\.\d+Z$/, "Z"),
    startedAtLocal: cologne(start),
    timezone: "Europe/Berlin",
    movingTime,
    elapsedTime: movingTime,
    distance,
    elevationGain: 0,
    averageHeartRate: 151,
    maxHeartRate: 180,
    averageWatts: null,
    normalizedWatts: null,
    powerFromMeter: null,
    kilojoules: null,
    relativeEffort: 64,
    averageTemp: null,
    trainer: false,
    commute: false,
    isPrivate,
  };
}

const hour = 3_600_000;
const activities = [
  activity(2, "Run", 2 * hour, 54 * 60, 9000, false),
  activity(1, "WeightTraining", 26 * hour, 36 * 60, 0, true),
];
mkdirSync(dir, { recursive: true });
writeFileSync(
  join(dir, "activities.json"),
  JSON.stringify({
    version: 1,
    syncedAt: new Date().toISOString(),
    ftp: null,
    activities,
    plans: {},
  }),
);
