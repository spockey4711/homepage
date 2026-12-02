import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/**
 * axe for every scan in tests/e2e (docs/QUALITAET.md, X3 and U2). On top of axe's
 * defaults it turns on `target-size` (WCAG 2.2 AA, 2.5.8: 24 x 24 CSS pixels or enough
 * room around), which axe-core ships disabled. `withRules()` and `include()` chain on it
 * as on a plain AxeBuilder; `options()` would replace the rule set, so never call it here.
 */
export function axe(page: Page) {
  const builder = new AxeBuilder({ page }).options({
    rules: { "target-size": { enabled: true } },
  });
  if (page.context().browser()?.browserType().name() === "firefox") {
    const analyze = builder.analyze.bind(builder);
    builder.analyze = async () => {
      await page.evaluate(hideElementReflection);
      return analyze();
    };
  }
  return builder;
}

/**
 * Playwright's Firefox crashes the page ("Page crashed") when a script reads
 * `ariaLabelledByElements` on a window the client opened (HOME-158, HOME-174); axe
 * reads it for every dialog name. Without the getters, axe falls back to the
 * attributes, which say the same here: the site never sets element references by script.
 */
function hideElementReflection() {
  for (const prop of Object.getOwnPropertyNames(Element.prototype)) {
    if (/^aria\w+Elements?$/.test(prop))
      Object.defineProperty(Element.prototype, prop, {
        configurable: true,
        value: undefined,
      });
  }
}

/** One line per failing node: rule, selector and axe's summary, readable in a diff. */
export async function violations(builder: AxeBuilder) {
  const result = await builder.analyze();
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`),
  );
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
