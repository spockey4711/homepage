import { demoTrainingSource } from "./demo";
import type { TrainingSource, TrainingSummary } from "./source";

export * from "./source";

/** The active source. Swap this for the Strava source once it exists. */
export const trainingSource: TrainingSource = demoTrainingSource;

/** Never lets a failing source break the page: falls back to "no data". */
export async function getTrainingSummary(
  source: TrainingSource = trainingSource,
): Promise<TrainingSummary | null> {
  try {
    return await source.getSummary();
  } catch {
    return null;
  }
}
