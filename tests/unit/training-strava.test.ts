// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Activity } from "@/lib/strava/activity";
import { cachePath, emptyCache, writeCache } from "@/lib/strava/cache";
import { getTrainingSummary, selectTrainingSource } from "@/lib/training";
import { demoSummary, demoTrainingSource } from "@/lib/training/demo";
import { sportOf } from "@/lib/training/sports";
import {
  DAY_REFERENCE_MINUTES,
  describeSession,
  GRAPH_DAYS,
  relativeWhen,
  stravaTrainingSource,
  summarizeTraining,
  WEEK_REFERENCE_MINUTES,
} from "@/lib/training/strava";

import { activity } from "./strava/fixtures";

// Thursday, 19 November 2026, 13:00 in Cologne.
const now = new Date("2026-11-19T12:00:00Z");

/** An activity of `sport` that started on `day` at `time` in Cologne (CET, UTC+1). */
function at(
  day: string,
  time: string,
  sport: string,
  minutes: number,
  overrides: Partial<Activity> = {},
): Activity {
  const hour = Number(time.slice(0, 2));
  const utc = `${day}T${String(hour - 1).padStart(2, "0")}${time.slice(2)}:00Z`;
  return activity({
    id: Date.parse(utc) / 1000,
    sport,
    name: "Evening Run",
    startedAt: utc,
    startedAtLocal: `${day}T${time}:00`,
    movingTime: minutes * 60,
    distance: 0,
    ...overrides,
  });
}

describe("sportOf", () => {
  it.each([
    ["WeightTraining", "Beine", "gym"],
    ["Workout", "Oberkörper", "gym"],
    ["Workout", "Hockey Training", "hockey"],
    ["Workout", "hockey", "hockey"],
    ["Run", "Evening Run", "laufen"],
    ["TrailRun", "Trail", "laufen"],
    ["VirtualRun", "Laufband", "laufen"],
    ["Swim", "Bahnen", "schwimmen"],
    ["Ride", "Runde", "rad"],
    ["VirtualRide", "Zwift", "rad"],
    ["GravelRide", "Gravel", "rad"],
  ])("files %s named %j under %s", (sport, name, expected) => {
    expect(sportOf({ sport, name })).toBe(expected);
  });

  it("counts hockey only from a workout, other sports keep their type", () => {
    expect(sportOf({ sport: "Run", name: "Lauf zum Hockey" })).toBe("laufen");
  });

  it.each(["Hike", "Walk", "Tennis", "Soccer", "HIIT", "Yoga"])(
    "leaves %s out",
    (sport) => {
      expect(sportOf({ sport, name: "Irgendwas" })).toBeNull();
    },
  );
});

describe("relativeWhen", () => {
  const today = "2026-11-19";
  it.each([
    ["2026-11-19T07:30:00", "heute Morgen"],
    ["2026-11-19T12:15:00", "heute Mittag"],
    ["2026-11-19T15:00:00", "heute Nachmittag"],
    ["2026-11-18T19:45:00", "gestern Abend"],
    ["2026-11-17T19:45:00", "vorgestern"],
    ["2026-11-15T10:00:00", "vor 4 Tagen"],
    ["2026-11-10T10:00:00", "vor einer Woche"],
    ["2026-10-29T10:00:00", "vor 3 Wochen"],
    ["2026-08-01T10:00:00", "vor 3 Monaten"],
  ])("says %s as %j", (start, expected) => {
    expect(relativeWhen(start, today)).toBe(expected);
  });

  it("never says more than the day and a part of it", () => {
    expect(relativeWhen("2026-11-19T07:31:12", today)).not.toMatch(/\d/);
  });
});

describe("describeSession", () => {
  it("gives distance and time for runs and swims, duration otherwise", () => {
    expect(
      describeSession({ distance: 8412, movingTime: 2530 }, "laufen"),
    ).toBe("8,4 km in 42:10");
    expect(
      describeSession({ distance: 1500, movingTime: 1930 }, "schwimmen"),
    ).toBe("1.500 m in 32:10");
    expect(describeSession({ distance: 0, movingTime: 2700 }, "gym")).toBe(
      "45 min",
    );
    expect(describeSession({ distance: 0, movingTime: 4800 }, "hockey")).toBe(
      "1 h 20 min",
    );
    expect(describeSession({ distance: 0, movingTime: 1800 }, "laufen")).toBe(
      "30 min",
    );
    expect(
      describeSession({ distance: 21100, movingTime: 6612 }, "laufen"),
    ).toBe("21,1 km in 1:50:12");
  });
});

describe("summarizeTraining", () => {
  const week = [
    at("2026-11-19", "07:30", "Run", 45, { distance: 8412 }),
    at("2026-11-18", "19:00", "WeightTraining", 60),
    at("2026-11-17", "20:00", "Workout", 90, { name: "Hockey" }),
    at("2026-11-16", "18:00", "Swim", 30, { distance: 1500 }),
    at("2026-11-15", "10:00", "Ride", 120),
    at("2026-11-14", "10:00", "Hike", 180),
    // Outside the seven days: shows in the graph only.
    at("2026-11-10", "10:00", "Run", 60, { distance: 10000 }),
  ];

  it("adds the seven days up against the reference, per sport and in total", () => {
    const summary = summarizeTraining(week, now);
    // 45 + 60 + 90 + 30 + 120 minutes; the ride counts, the hike does not.
    expect(summary.total).toBe(
      Math.round((345 / WEEK_REFERENCE_MINUTES) * 100),
    );
    const load = Object.fromEntries(
      summary.sports.map((s) => [s.sport, s.load]),
    );
    expect(load).toEqual({
      hockey: Math.round((90 / WEEK_REFERENCE_MINUTES) * 100) / 100,
      gym: Math.round((60 / WEEK_REFERENCE_MINUTES) * 100) / 100,
      laufen: Math.round((45 / WEEK_REFERENCE_MINUTES) * 100) / 100,
      schwimmen: Math.round((30 / WEEK_REFERENCE_MINUTES) * 100) / 100,
    });
    expect(summary.isDemo).toBe(false);
  });

  it("lists the monitor's sports by load, with no row for rides", () => {
    const summary = summarizeTraining(week, now);
    expect(summary.sports.map((s) => s.sport)).toEqual([
      "hockey",
      "gym",
      "laufen",
      "schwimmen",
    ]);
  });

  it("draws the load of each calendar day, today last", () => {
    const { daily } = summarizeTraining(week, now);
    const day = (minutes: number) =>
      Math.round((minutes / DAY_REFERENCE_MINUTES) * 100);
    expect(daily).toHaveLength(GRAPH_DAYS);
    // 6 to 19 November; the ride (15th) counts, the hike (14th) does not.
    expect(daily).toEqual([
      0,
      0,
      0,
      0,
      day(60),
      0,
      0,
      0,
      0,
      day(120),
      day(30),
      day(90),
      day(60),
      day(45),
    ]);
  });

  it("adds a day's sessions up and caps the day at 100 %", () => {
    const { daily } = summarizeTraining(
      [
        at("2026-11-19", "07:00", "Run", 40),
        at("2026-11-19", "18:00", "WeightTraining", 50),
        at("2026-11-18", "10:00", "Workout", 200, { name: "Hockey" }),
      ],
      now,
    );
    expect(daily.slice(-2)).toEqual([
      100,
      Math.round((90 / DAY_REFERENCE_MINUTES) * 100),
    ]);
  });

  it("caps the load at 100 %", () => {
    const lots = Array.from({ length: 7 }, (_, i) =>
      at(`2026-11-1${3 + i}`, "08:00", "WeightTraining", 120),
    );
    const summary = summarizeTraining(lots, now);
    expect(summary.total).toBe(100);
    expect(summary.sports.find((s) => s.sport === "gym")?.load).toBe(1);
  });

  it("names the last session by sport, distance, time and a coarse day", () => {
    expect(summarizeTraining(week, now).last).toEqual({
      sport: "laufen",
      summary: "8,4 km in 45:00",
      when: "heute Morgen",
    });
  });

  it("skips unlisted sports for the last session", () => {
    const summary = summarizeTraining(
      [
        at("2026-11-19", "08:00", "Walk", 30),
        at("2026-11-18", "19:00", "Workout", 75, { name: "Hockey" }),
      ],
      now,
    );
    expect(summary.last).toEqual({
      sport: "hockey",
      summary: "1 h 15 min",
      when: "gestern Abend",
    });
  });

  it("names a ride as the last session by its duration", () => {
    const summary = summarizeTraining(
      [
        at("2026-11-19", "09:00", "Ride", 21, { distance: 7300 }),
        at("2026-11-18", "19:00", "Workout", 75, { name: "Hockey" }),
      ],
      now,
    );
    expect(summary.last).toEqual({
      sport: "rad",
      summary: "21 min",
      when: "heute Morgen",
    });
    expect(summary.total).toBe(Math.round((96 / WEEK_REFERENCE_MINUTES) * 100));
  });

  it("counts private activities in the summary, without what identifies them", () => {
    const summary = summarizeTraining(
      [
        at("2026-11-19", "07:31", "Run", 45, {
          isPrivate: true,
          name: "Lauf am Decksteiner Weiher",
          averageHeartRate: 151,
          maxHeartRate: 183,
          relativeEffort: 97,
          distance: 8412,
        }),
      ],
      now,
    );
    expect(summary.total).toBeGreaterThan(0);
    expect(
      summary.sports.find((s) => s.sport === "laufen")!.load,
    ).toBeGreaterThan(0);
    expect(summary.daily.at(-1)).toBeGreaterThan(0);
    expect(summary.last).toEqual({
      sport: "laufen",
      summary: "8,4 km in 45:00",
      when: "heute Morgen",
    });
    expect(JSON.stringify(summary)).not.toMatch(
      /Decksteiner|Weiher|151|183|97|07:31|2026/,
    );
  });

  it("shows no name, heart rate or start time", () => {
    const text = JSON.stringify(
      summarizeTraining(
        [
          at("2026-11-19", "07:31", "Run", 45, {
            name: "Lauf am Decksteiner Weiher",
            averageHeartRate: 151,
            maxHeartRate: 183,
            distance: 8412,
          }),
        ],
        now,
      ),
    );
    expect(text).not.toMatch(/Decksteiner|151|183|07:31|2026/);
  });

  it("has nothing to show without activities", () => {
    const summary = summarizeTraining([], now);
    expect(summary.total).toBe(0);
    expect(summary.daily.every((v) => v === 0)).toBe(true);
    expect(summary.last).toBeNull();
    expect(summary.sports).toHaveLength(4);
  });
});

describe("stravaTrainingSource", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "training-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("falls back to the demo data while there is no cache", async () => {
    const summary = await stravaTrainingSource(dir, () => now).getSummary();
    expect(summary).toBe(demoSummary);
    expect(summary.isDemo).toBe(true);
  });

  it("falls back to the demo data on a cache it cannot read", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await writeFile(cachePath(dir), "{ not json");
    expect(await stravaTrainingSource(dir, () => now).getSummary()).toBe(
      demoSummary,
    );
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("serves the cache once a sync has written it", async () => {
    await writeCache(dir, {
      ...emptyCache,
      syncedAt: now.toISOString(),
      activities: [at("2026-11-18", "19:00", "WeightTraining", 60)],
    });
    const summary = await stravaTrainingSource(dir, () => now).getSummary();
    expect(summary.isDemo).toBe(false);
    expect(summary.last?.sport).toBe("gym");
  });

  it("shows real zeros after a sync that found nothing", async () => {
    await writeCache(dir, { ...emptyCache, syncedAt: now.toISOString() });
    const summary = await stravaTrainingSource(dir, () => now).getSummary();
    expect(summary.isDemo).toBe(false);
    expect(summary.total).toBe(0);
  });
});

describe("selectTrainingSource", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses the demo data without the Strava app keys", async () => {
    vi.stubEnv("STRAVA_CLIENT_ID", "");
    vi.stubEnv("STRAVA_CLIENT_SECRET", "");
    expect(selectTrainingSource()).toBe(demoTrainingSource);
    expect((await getTrainingSummary())?.isDemo).toBe(true);
  });

  it("uses the demo data with only half of the keys", () => {
    vi.stubEnv("STRAVA_CLIENT_ID", "42");
    vi.stubEnv("STRAVA_CLIENT_SECRET", "");
    expect(selectTrainingSource()).toBe(demoTrainingSource);
  });

  it("reads the cache in DATA_DIR once the keys are set", async () => {
    const dir = await mkdtemp(join(tmpdir(), "training-env-"));
    try {
      await writeCache(dir, {
        ...emptyCache,
        syncedAt: new Date().toISOString(),
        activities: [],
      });
      vi.stubEnv("STRAVA_CLIENT_ID", "42");
      vi.stubEnv("STRAVA_CLIENT_SECRET", "s3cret");
      vi.stubEnv("DATA_DIR", dir);
      expect(selectTrainingSource()).not.toBe(demoTrainingSource);
      expect((await getTrainingSummary())?.isDemo).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("falls back to the demo data when the keys are set but DATA_DIR is empty", async () => {
    const dir = await mkdtemp(join(tmpdir(), "training-empty-"));
    try {
      vi.stubEnv("STRAVA_CLIENT_ID", "42");
      vi.stubEnv("STRAVA_CLIENT_SECRET", "s3cret");
      vi.stubEnv("DATA_DIR", dir);
      expect(await getTrainingSummary()).toBe(demoSummary);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
