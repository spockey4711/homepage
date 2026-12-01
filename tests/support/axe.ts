import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

/**
 * axe for every scan in tests/e2e (docs/QUALITAET.md, X3 and U2). On top of axe's
 * defaults it turns on `target-size` (WCAG 2.2 AA, 2.5.8: 24 x 24 CSS pixels or enough
 * room around), which axe-core ships disabled. `withRules()` and `include()` chain on it
 * as on a plain AxeBuilder; `options()` would replace the rule set, so never call it here.
 */
export function axe(page: Page) {
  return new AxeBuilder({ page }).options({
    rules: { "target-size": { enabled: true } },
  });
}

/** One line per failing node: rule, selector and axe's summary, readable in a diff. */
export async function violations(builder: AxeBuilder) {
  const result = await builder.analyze();
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`),
  );
}

export const PHASES = [
  "dawn",
  "day",
  "dusk",
  "night",
] as const satisfies readonly Phase[];

/** A ?zeit= value that lies in the given day phase in Cologne today. */
export function zeitIn(phase: Phase): string {
  const sun = cologneClock.sunTimes(cologneClock.cologneDay(new Date()));
  const min = {
    dawn: sun.rise + 10,
    day: 12 * 60,
    dusk: sun.set,
    night: 23 * 60,
  }[phase];
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Resolves once every transition and finite animation (sheet, wallpaper, window) has
 * ended: mid-way axe reads the new ink against the old background.
 */
export async function settled(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !== Infinity &&
            (a instanceof CSSTransition || a instanceof CSSAnimation),
        )
        .map((a) => a.finished),
    ),
  );
}
