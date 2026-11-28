import { describe, expect, it } from "vitest";

import { cologneClock, createCologneClock } from "@/lib/time/cologne-clock";
import { phaseBootScript } from "@/lib/time/phase-boot";

const { cologneDay, sunTimes, phaseFor, hhmm, parseZeit, phaseAt } =
  cologneClock;

describe("cologneDay", () => {
  it("reads wall time in Cologne in winter (UTC+1)", () => {
    const d = cologneDay(new Date("2026-11-28T11:10:00Z"));
    expect(d).toMatchObject({
      y: 2026,
      m: 11,
      d: 28,
      min: 12 * 60 + 10,
      utcOffsetMin: 60,
    });
  });

  it("reads wall time in Cologne in summer (UTC+2)", () => {
    const d = cologneDay(new Date("2026-06-21T20:30:00Z"));
    expect(d).toMatchObject({
      m: 6,
      d: 21,
      min: 22 * 60 + 30,
      utcOffsetMin: 120,
    });
  });

  it("rolls over the date at Cologne midnight, not UTC midnight", () => {
    const d = cologneDay(new Date("2026-11-28T23:30:00Z"));
    expect(d).toMatchObject({ d: 29, min: 30 });
  });
});

describe("sunTimes", () => {
  // Reference values for Cologne (timeanddate.com), the NOAA approximation is within minutes.
  it("matches the winter sunrise and sunset", () => {
    const sun = sunTimes({ y: 2026, m: 12, d: 21, utcOffsetMin: 60 });
    expect(Math.abs(sun.rise - (8 * 60 + 33))).toBeLessThanOrEqual(6);
    expect(Math.abs(sun.set - (16 * 60 + 29))).toBeLessThanOrEqual(6);
  });

  it("matches the summer sunrise and sunset", () => {
    const sun = sunTimes({ y: 2026, m: 6, d: 21, utcOffsetMin: 120 });
    expect(Math.abs(sun.rise - (5 * 60 + 18))).toBeLessThanOrEqual(6);
    expect(Math.abs(sun.set - (21 * 60 + 52))).toBeLessThanOrEqual(6);
  });
});

describe("phaseFor", () => {
  const sun = { rise: 8 * 60, set: 16 * 60 + 30 };
  it.each([
    [3 * 60, "night"],
    [7 * 60 + 30, "dawn"],
    [12 * 60, "day"],
    [16 * 60, "dusk"],
    [17 * 60, "dusk"],
    [22 * 60 + 30, "night"],
  ] as const)("%i min is %s", (min, phase) => {
    expect(phaseFor(min, sun)).toBe(phase);
  });
});

describe("hhmm and ?zeit=", () => {
  it("formats minutes and wraps around midnight", () => {
    expect(hhmm(0)).toBe("00:00");
    expect(hhmm(22 * 60 + 30)).toBe("22:30");
    expect(hhmm(1440 + 5)).toBe("00:05");
    expect(hhmm(-10)).toBe("23:50");
  });

  it("parses the time override from the query string", () => {
    expect(parseZeit("?zeit=22:30")).toBe(22 * 60 + 30);
    expect(parseZeit("?a=1&zeit=7:05")).toBe(7 * 60 + 5);
    expect(parseZeit("?zeit=22%3A30")).toBe(22 * 60 + 30);
    expect(parseZeit("?zeit=25:00")).toBeNull();
    expect(parseZeit("?zeit=abc")).toBeNull();
    expect(parseZeit("")).toBeNull();
  });

  it("lets the override win over the real clock", () => {
    const noon = new Date("2026-11-28T11:00:00Z");
    expect(phaseAt(noon, null)).toBe("day");
    expect(phaseAt(noon, 22 * 60 + 30)).toBe("night");
  });
});

describe("phase boot script", () => {
  it("is the same self-contained factory and sets data-phase before paint", () => {
    expect(typeof createCologneClock).toBe("function");
    window.history.replaceState(null, "", "/?zeit=22:30");
    delete document.documentElement.dataset.phase;
    new Function(phaseBootScript)();
    expect(document.documentElement.dataset.phase).toBe("night");

    window.history.replaceState(null, "", "/?zeit=12:00");
    new Function(phaseBootScript)();
    expect(document.documentElement.dataset.phase).toBe("day");
  });
});
