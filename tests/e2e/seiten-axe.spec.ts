import { expect, test } from "@playwright/test";

import { axe, settled, violations } from "../support/axe";
import { CASE_STUDIES, PAGES } from "../support/pages";
import { PHASES, zeitIn } from "../support/phases";

// docs/QUALITAET.md, X3: axe on every page and in every phase, the whole document with
// the shell's chrome. The home page in every phase is in tageszeit.spec.ts (desktop) and
// mobile-glass.spec.ts (phone); single windows in their own specs.

// The 3D bundle of a demo is blocked, as in demos.spec.ts: software WebGL takes the CPU
// the parallel tests need. axe checks the page shell with its still image.
test.beforeEach(async ({ page }) => {
  await page.route("**/demos/*/assets/mount-*.js", (r) => r.abort());
});

test.describe("axe on every page", () => {
  // One test per page and phase: short tests spread evenly over the CI shards.
  for (const path of PAGES) {
    for (const phase of PHASES) {
      test(`${path} at ${phase}`, async ({ page }) => {
        await page.goto(`${path}?zeit=${zeitIn(phase)}`);
        await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
        // Every page has its h1 at once; on the 404 also while the cat reads.
        await expect(
          page.getByRole("heading", { level: 1 }).first(),
        ).toBeVisible();
        // The 404's answer fades in once the cat has read the address, after a timer
        // and not an animation settled() could wait for. Scanned mid-fade, axe blends
        // the half-transparent button with the night wallpaper (HOME-161).
        const answer = page.getByTestId("nf-meta");
        if ((await answer.count()) > 0) {
          await expect(answer).not.toHaveClass(/is-waiting/);
        }
        await settled(page);
        expect(await violations(axe(page))).toEqual([]);
      });
    }
  }
});

test.describe("axe on the case study window", () => {
  for (const slug of CASE_STUDIES) {
    for (const phase of PHASES) {
      test(`${slug} at ${phase}`, async ({ page }) => {
        await page.goto(`/?zeit=${zeitIn(phase)}`);
        await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
        const link = page
          .locator(`[data-win="${slug}"]`)
          .getByRole("link", { name: /Case Study/ });
        // On the phone the stretched card link lies under the picture.
        await link.evaluate((el) =>
          el.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        await link.click();
        await expect(page).toHaveURL(new RegExp(`/projekte/${slug}$`));
        await expect(page.locator(`[data-win="case-${slug}"]`)).toBeVisible();
        await settled(page);
        expect(await violations(axe(page))).toEqual([]);
      });
    }
  }
});
