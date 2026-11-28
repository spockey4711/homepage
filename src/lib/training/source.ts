// Training data for the system monitor and the menu bar load indicator.
// The UI only knows this interface. Two sources implement it: the demo data
// (demo.ts) and the Strava cache (strava.ts); index.ts picks one per request.
// Client components import from this file, not from index.ts, which reads files.

/** Every sport that counts towards the load, the daily curve and the last session. */
export const SPORTS = ["gym", "laufen", "hockey", "schwimmen", "rad"] as const;
export type Sport = (typeof SPORTS)[number];

/** The sports with a row of their own in the system monitor; rides count only in the total. */
export const MONITOR_SPORTS = ["gym", "laufen", "hockey", "schwimmen"] as const;
export type MonitorSport = (typeof MONITOR_SPORTS)[number];

export const SPORT_LABEL: Record<Sport, string> = {
  gym: "Gym",
  laufen: "Laufen",
  hockey: "Hockey",
  schwimmen: "Schwimmen",
  rad: "Rad",
};

export interface SportLoad {
  sport: MonitorSport;
  /** Share of the 7-day reference load, 0..1, on the same yardstick as `total`. */
  load: number;
}

export interface LastSession {
  sport: Sport;
  /** Visible summary without exact start time or place, e.g. "8,4 km in 42:10". */
  summary: string;
  /** Coarse relative day, e.g. "gestern Abend"; never an exact time. */
  when: string;
}

export interface TrainingSummary {
  /** Overall 7-day load in percent, 0..100. */
  total: number;
  /**
   * Load per calendar day for the graph, 0..100, oldest first, today last.
   * Measured values only: the graph draws them as they are and never moves on its own.
   */
  daily: number[];
  sports: SportLoad[];
  last: LastSession | null;
  /** true while the numbers are made up; the UI says so. */
  isDemo: boolean;
}

export interface TrainingSource {
  getSummary(): Promise<TrainingSummary>;
}
