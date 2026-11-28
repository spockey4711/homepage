import type { TrainingSource, TrainingSummary } from "./source.ts";

/** Fixed example numbers from the prototype. Clearly flagged as demo data in the UI. */
export const demoSummary: TrainingSummary = {
  total: 54,
  history: [
    38, 52, 44, 70, 58, 31, 49, 66, 54, 61, 47, 72, 56, 50, 63, 41, 58, 54,
  ],
  sports: [
    { sport: "gym", load: 0.62, paused: false },
    { sport: "laufen", load: 0.48, paused: false },
    { sport: "hockey", load: 0.35, paused: false },
    { sport: "schwimmen", load: 0.2, paused: false },
    { sport: "rad", load: 0, paused: true },
  ],
  last: { sport: "laufen", summary: "8,4 km in 42:10", when: "gestern" },
  isDemo: true,
};

export const demoTrainingSource: TrainingSource = {
  async getSummary() {
    return demoSummary;
  },
};
