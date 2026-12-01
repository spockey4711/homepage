import { describe, expect, it } from "vitest";

import { cologneClock, createCologneClock } from "@/lib/time/cologne-clock";
import { phaseBootScript } from "@/lib/time/phase-boot";
import { PHASE_THEME_COLOR } from "@/lib/time/theme-color";

const {
  cologneDay,
  sunTimes,
  sunPosition,
  applySun,
  phaseFor,
  hhmm,
  parseZeit,
  phaseAt,
} = cologneClock;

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

describe("sunPosition", () => {
  const winter = { y: 2026, m: 12, d: 21, utcOffsetMin: 60 };
  const summer = { y: 2026, m: 6, d: 21, utcOffsetMin: 120 };
  const equinox = { y: 2026, m: 3, d: 20, utcOffsetMin: 60 };
  const near = (a: number, b: number, tol: number) =>
    expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

  // Known values for Cologne (50.94 N): noon height is 90 - latitude + declination, and
  // the bearings of sunrise and sunset at the solstices and the equinox (timeanddate.com).
  it("stands 15.6 degrees high at the winter solstice noon, due south", () => {
    const sun = sunTimes(winter);
    const pos = sunPosition(winter, (sun.rise + sun.set) / 2);
    near(pos.altitude, 15.6, 0.3);
    near(pos.azimuth, 180, 1);
  });

  it("stands 62.5 degrees high at the summer solstice noon, due south", () => {
    const sun = sunTimes(summer);
    const pos = sunPosition(summer, (sun.rise + sun.set) / 2);
    near(pos.altitude, 62.5, 0.3);
    near(pos.azimuth, 180, 2);
  });

  it("rises in the north-east in June and the south-east in December", () => {
    const june = sunTimes(summer);
    near(sunPosition(summer, june.rise).azimuth, 49, 1.5);
    near(sunPosition(summer, june.set).azimuth, 311, 1.5);
    const dec = sunTimes(winter);
    near(sunPosition(winter, dec.rise).azimuth, 128, 1.5);
    near(sunPosition(winter, dec.set).azimuth, 232, 1.5);
  });

  it("rises due east and sets due west at the equinox", () => {
    const sun = sunTimes(equinox);
    near(sunPosition(equinox, sun.rise).azimuth, 90, 1.5);
    near(sunPosition(equinox, sun.set).azimuth, 270, 1.5);
  });

  it("agrees with sunTimes: the sun sits on the horizon at rise and set", () => {
    for (const day of [winter, summer, equinox]) {
      const sun = sunTimes(day);
      // Sunrise counts the upper limb with refraction: 0.83 degrees below geometric.
      near(sunPosition(day, sun.rise).altitude, -0.83, 0.3);
      near(sunPosition(day, sun.set).altitude, -0.83, 0.3);
    }
  });

  it("stays below the horizon at night and is lowest around solar midnight", () => {
    expect(sunPosition(winter, 22 * 60 + 30).altitude).toBeLessThan(-40);
    expect(sunPosition(summer, 0).altitude).toBeLessThan(-10);
    expect(sunPosition(summer, 1 * 60 + 30).altitude).toBeLessThan(
      sunPosition(summer, 23 * 60).altitude,
    );
  });

  // An independent algorithm (the Astronomy Answers formulas behind suncalc), so the
  // NOAA terms are checked over whole days, not just at a few anchors.
  function reference(date: Date) {
    const rad = Math.PI / 180;
    const d = date.getTime() / 864e5 - 0.5 + 2440588 - 2451545;
    const M = rad * (357.5291 + 0.98560028 * d);
    const C =
      rad *
      (1.9148 * Math.sin(M) +
        0.02 * Math.sin(2 * M) +
        0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;
    const e = rad * 23.4397;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    const H = rad * (280.16 + 360.9856235 * d) + rad * cologneClock.lon - ra;
    const phi = rad * cologneClock.lat;
    const altitude =
      Math.asin(
        Math.sin(phi) * Math.sin(dec) +
          Math.cos(phi) * Math.cos(dec) * Math.cos(H),
      ) / rad;
    const azimuth =
      Math.atan2(
        Math.sin(H),
        Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi),
      ) /
        rad +
      180;
    return { altitude, azimuth };
  }

  it.each([
    "2026-01-15",
    "2026-03-20",
    "2026-06-21",
    "2026-09-01",
    "2026-12-21",
  ])("matches an independent ephemeris over the day of %s", (iso) => {
    for (let h = 0; h < 24; h += 1) {
      const date = new Date(`${iso}T${String(h).padStart(2, "0")}:00:00Z`);
      const day = cologneDay(date);
      const ours = sunPosition(day, day.min);
      const ref = reference(date);
      near(ours.altitude, ref.altitude, 0.6);
      // The bearing races around the zenith at a high noon sun; compare it by day only.
      if (ref.altitude > -5) near(ours.azimuth, ref.azimuth, 1.5);
    }
  });
});

describe("applySun", () => {
  it("writes whole degrees to the root and only when they change", () => {
    const style = document.documentElement.style;
    applySun({ azimuth: 151.6, altitude: 12.2 });
    expect(style.getPropertyValue("--sun-az")).toBe("152");
    expect(style.getPropertyValue("--sun-alt")).toBe("12");
    applySun({ azimuth: 359.9, altitude: -0.4 });
    expect(style.getPropertyValue("--sun-az")).toBe("0");
    expect(style.getPropertyValue("--sun-alt")).toBe("0");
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
    // The sun stands high in the south at noon, so the windows get short shadows.
    const style = document.documentElement.style;
    expect(Number(style.getPropertyValue("--sun-alt"))).toBeGreaterThan(10);
    expect(Number(style.getPropertyValue("--sun-az"))).toBeGreaterThan(150);
    expect(Number(style.getPropertyValue("--sun-az"))).toBeLessThan(210);
  });

  it("tints the theme colour to the phase it sets", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = PHASE_THEME_COLOR.day;
    document.head.append(meta);
    try {
      window.history.replaceState(null, "", "/?zeit=22:30");
      new Function(phaseBootScript)();
      expect(meta.content).toBe(PHASE_THEME_COLOR.night);

      window.history.replaceState(null, "", "/?zeit=12:00");
      new Function(phaseBootScript)();
      expect(meta.content).toBe(PHASE_THEME_COLOR.day);
    } finally {
      meta.remove();
      window.history.replaceState(null, "", "/");
    }
  });
});
