import { Suspense } from "react";

import { readTrainingSummary } from "@/lib/training";

import { MenuLoad } from "./MenuLoad";

async function LiveLoad() {
  return <MenuLoad summary={await readTrainingSummary()} />;
}

/**
 * The menu bar's load as a dynamic hole in the static shell (docs/adr/0006):
 * the placeholder is prerendered, the numbers stream in with the response.
 */
export function TrainingLoad() {
  return (
    <Suspense fallback={<MenuLoad summary={null} />}>
      <LiveLoad />
    </Suspense>
  );
}
