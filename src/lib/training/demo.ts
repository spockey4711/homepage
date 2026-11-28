import type { TrainingSource, TrainingSummary } from "./source.ts";

/** Fixed example numbers from the prototype. Clearly flagged as demo data in the UI. */
export const demoSummary: TrainingSummary = {
  total: 54,
  daily: [50, 0, 75, 38, 0, 63, 45, 0, 50, 75, 0, 38, 63, 0],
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
