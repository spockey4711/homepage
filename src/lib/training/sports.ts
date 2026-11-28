import type { Sport } from "./source.ts";
import type { Activity } from "../strava/activity.ts";

// Which Strava activity counts as which sport of the system monitor
// (docs/STRAVA.md, "Sportarten"). Strava has no hockey sport type, so a
// Workout whose name contains "Hockey" counts as hockey; the name is only
// read here and never shown. Everything not listed (Hike, Walk, Tennis, ...)
// is no sport of the monitor and stays out of the load.

const BY_TYPE: ReadonlyMap<string, Sport> = new Map([
  ["WeightTraining", "gym"],
  ["Workout", "gym"],
  ["Run", "laufen"],
  ["TrailRun", "laufen"],
  ["VirtualRun", "laufen"],
  ["Swim", "schwimmen"],
  ["Ride", "rad"],
  ["VirtualRide", "rad"],
  ["GravelRide", "rad"],
  ["MountainBikeRide", "rad"],
  ["EBikeRide", "rad"],
  ["EMountainBikeRide", "rad"],
  ["Handcycle", "rad"],
  ["Velomobile", "rad"],
]);

/** Sports listed as paused: shown with no load, never counted, never "last training". */
export const PAUSED_SPORTS: ReadonlySet<Sport> = new Set<Sport>(["rad"]);

/** The monitor's sport for a Strava activity, null when it is none of them. */
export function sportOf(
  activity: Pick<Activity, "sport" | "name">,
): Sport | null {
  if (activity.sport === "Workout" && /hockey/i.test(activity.name)) {
    return "hockey";
  }
  return BY_TYPE.get(activity.sport) ?? null;
}
