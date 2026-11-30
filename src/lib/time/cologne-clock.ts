// Cologne time, sunrise/sunset and the day phase that tints the whole OS.
//
// Everything lives inside one self-contained factory on purpose: the same source is
// serialised into an inline <head> script (see phase-boot.ts) so the wallpaper has the
// right phase before the first paint, without a second copy of the math. Keep this
// function free of references to anything outside its own body.

export type Phase = "night" | "dawn" | "day" | "dusk";

export interface CologneDay {
  /** Minutes since local midnight in Cologne, 0..1439. */
  min: number;
  y: number;
  m: number;
  d: number;
  /** e.g. "Sa 28.11." */
  label: string;
  /** Offset of Cologne local time to UTC in minutes (60 in winter, 120 in summer). */
  utcOffsetMin: number;
}

export interface SunTimes {
  /** Local minutes since midnight. */
  rise: number;
  set: number;
}

/** Where the sun stands over Cologne, in degrees. */
export interface SunPosition {
  /** Compass bearing: 90 east, 180 south, 270 west. */
  azimuth: number;
  /** Above the horizon, negative below it (geometric, without refraction). */
  altitude: number;
}

export interface CologneClock {
  readonly tz: string;
  readonly lat: number;
  readonly lon: number;
  cologneDay(date: Date): CologneDay;
  sunTimes(day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">): SunTimes;
  /** Sun position at a local minute of the given day. */
  sunPosition(
    day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">,
    min: number,
  ): SunPosition;
  /**
   * Writes the sun position to `--sun-az` and `--sun-alt` on <html>, rounded to whole
   * degrees and only when they changed. The window shadows are pure CSS on top of these
   * two numbers (src/styles/schatten.css).
   */
  applySun(pos: SunPosition): void;
  phaseFor(min: number, sun: SunTimes): Phase;
  hhmm(min: number): string;
  /** Reads `?zeit=22:30` from a query string; null if absent or invalid. */
  parseZeit(search: string): number | null;
  /** Phase for a moment, honouring an optional override in minutes. */
  phaseAt(date: Date, overrideMin: number | null): Phase;
  /**
   * Sets <html data-phase> and the sun position from the current URL and clock. Used by
   * the boot script.
   */
  boot(): void;
}

export function createCologneClock(): CologneClock {
  const tz = "Europe/Berlin";
  const lat = 50.938;
  const lon = 6.96;
  const fmt = new Intl.DateTimeFormat("de-DE", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });

  function cologneDay(date: Date): CologneDay {
    const p: Record<string, string> = {};
    for (const part of fmt.formatToParts(date)) p[part.type] = part.value;
    const y = Number(p.year);
    const m = Number(p.month);
    const d = Number(p.day);
    const h = Number(p.hour);
    const mi = Number(p.minute);
    const wall = Date.UTC(y, m - 1, d, h, mi);
    const utcMinute = Math.floor(date.getTime() / 60000) * 60000;
    const utcOffsetMin = Math.round((wall - utcMinute) / 60000);
    const weekday = (p.weekday ?? "").replace(".", "");
    return {
      min: h * 60 + mi,
      y,
      m,
      d,
      label: `${weekday} ${d}.${m}.`,
      utcOffsetMin,
    };
  }

  const rad = Math.PI / 180;

  // NOAA approximation of the equation of time (minutes) and the solar declination
  // (radians) for a calendar day, accurate to a few minutes and a fraction of a degree.
  function solar(day: Pick<CologneDay, "y" | "m" | "d">): {
    eq: number;
    decl: number;
  } {
    const start = Date.UTC(day.y, 0, 1);
    const n =
      Math.floor((Date.UTC(day.y, day.m - 1, day.d) - start) / 864e5) + 1;
    const g = ((2 * Math.PI) / 365) * (n - 1);
    const eq =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(g) -
        0.032077 * Math.sin(g) -
        0.014615 * Math.cos(2 * g) -
        0.040849 * Math.sin(2 * g));
    const decl =
      0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g);
    return { eq, decl };
  }

  function sunTimes(
    day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">,
  ): SunTimes {
    const { eq, decl } = solar(day);
    const phi = lat * rad;
    const ha =
      Math.acos(
        Math.cos(90.833 * rad) / (Math.cos(phi) * Math.cos(decl)) -
          Math.tan(phi) * Math.tan(decl),
      ) / rad;
    return {
      rise: Math.round(720 - 4 * (lon + ha) - eq + day.utcOffsetMin),
      set: Math.round(720 - 4 * (lon - ha) - eq + day.utcOffsetMin),
    };
  }

  function sunPosition(
    day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">,
    min: number,
  ): SunPosition {
    const { eq, decl } = solar(day);
    const phi = lat * rad;
    // True solar time in minutes, then the hour angle: 0 at solar noon, 15 deg per hour.
    const solarMin = min - day.utcOffsetMin + eq + 4 * lon;
    const h = (solarMin / 4 - 180) * rad;
    const sinAlt =
      Math.sin(phi) * Math.sin(decl) +
      Math.cos(phi) * Math.cos(decl) * Math.cos(h);
    const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / rad;
    const fromSouth = Math.atan2(
      Math.sin(h),
      Math.cos(h) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi),
    );
    const azimuth = (((fromSouth / rad + 180) % 360) + 360) % 360;
    return { azimuth, altitude };
  }

  function applySun(pos: SunPosition): void {
    const style = document.documentElement.style;
    const az = String(Math.round(pos.azimuth) % 360);
    const alt = String(Math.round(pos.altitude));
    if (style.getPropertyValue("--sun-az") !== az) {
      style.setProperty("--sun-az", az);
    }
    if (style.getPropertyValue("--sun-alt") !== alt) {
      style.setProperty("--sun-alt", alt);
    }
  }

  function phaseFor(min: number, sun: SunTimes): Phase {
    if (min < sun.rise - 40 || min > sun.set + 50) return "night";
    if (min < sun.rise + 60) return "dawn";
    if (min > sun.set - 60) return "dusk";
    return "day";
  }

  function hhmm(min: number): string {
    const v = ((Math.round(min) % 1440) + 1440) % 1440;
    return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
  }

  function parseZeit(search: string): number | null {
    const match = /[?&]zeit=(\d{1,2})(?::|%3A)(\d{2})(?:&|$)/i.exec(search);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h > 23 || m > 59) return null;
    return h * 60 + m;
  }

  function phaseAt(date: Date, overrideMin: number | null): Phase {
    const day = cologneDay(date);
    return phaseFor(overrideMin ?? day.min, sunTimes(day));
  }

  function boot(): void {
    try {
      const day = cologneDay(new Date());
      const min = parseZeit(location.search) ?? day.min;
      document.documentElement.dataset.phase = phaseFor(min, sunTimes(day));
      applySun(sunPosition(day, min));
    } catch {
      // Without Intl the page simply stays in the default day phase.
    }
  }

  return {
    tz,
    lat,
    lon,
    cologneDay,
    sunTimes,
    sunPosition,
    applySun,
    phaseFor,
    hhmm,
    parseZeit,
    phaseAt,
    boot,
  };
}

export const cologneClock = createCologneClock();

export const PHASE_NAME: Record<Phase, string> = {
  night: "Nacht",
  dawn: "Morgen",
  day: "Tag",
  dusk: "Abend",
};
