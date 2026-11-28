import { dataDir, stravaConfigured } from "@/lib/strava/env";

import { demoTrainingSource } from "./demo";
import type { TrainingSource, TrainingSummary } from "./source";
import { stravaTrainingSource } from "./strava";

// Server-only entry point: the Strava source reads files. Client components
// import types and labels from "./source" instead.

export * from "./source";

/**
 * The active source, chosen per call from the environment: Strava once its
 * app keys are set (docs/STRAVA.md), the demo data otherwise. The Strava
 * source itself falls back to the demo data while there is no cache.
 */
export function selectTrainingSource(): TrainingSource {
  return stravaConfigured()
    ? stravaTrainingSource(dataDir())
    : demoTrainingSource;
}

/** Never lets a failing source break the page: falls back to "no data". */
export async function getTrainingSummary(
  source: TrainingSource = selectTrainingSource(),
): Promise<TrainingSummary | null> {
  try {
    return await source.getSummary();
  } catch {
    return null;
  }
}
