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

export interface CologneClock {
  readonly tz: string;
  readonly lat: number;
  readonly lon: number;
  cologneDay(date: Date): CologneDay;
  sunTimes(day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">): SunTimes;
  phaseFor(min: number, sun: SunTimes): Phase;
  hhmm(min: number): string;
  /** Reads `?zeit=22:30` from a query string; null if absent or invalid. */
  parseZeit(search: string): number | null;
  /** Phase for a moment, honouring an optional override in minutes. */
  phaseAt(date: Date, overrideMin: number | null): Phase;
  /** Sets <html data-phase> from the current URL and clock. Used by the boot script. */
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

  // NOAA approximation, accurate to a few minutes, which is plenty for day and night.
  function sunTimes(
    day: Pick<CologneDay, "y" | "m" | "d" | "utcOffsetMin">,
  ): SunTimes {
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
    const phi = (lat * Math.PI) / 180;
    const ha =
      (Math.acos(
        Math.cos((90.833 * Math.PI) / 180) / (Math.cos(phi) * Math.cos(decl)) -
          Math.tan(phi) * Math.tan(decl),
      ) *
        180) /
      Math.PI;
    return {
      rise: Math.round(720 - 4 * (lon + ha) - eq + day.utcOffsetMin),
      set: Math.round(720 - 4 * (lon - ha) - eq + day.utcOffsetMin),
    };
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
      document.documentElement.dataset.phase = phaseAt(
        new Date(),
        parseZeit(location.search),
      );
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
