import { expect, test, type Page } from "@playwright/test";

import { stationStates, werkbank, werkbankChip } from "@/content/werkbank";

import { axe } from "../support/axe";
import { nextLinkKey } from "../support/keyboard";
import { PHASES } from "../support/phases";

// The workbench (src/content/werkbank.ts): the live chip "baut gerade: ..." opens a window
// on the desktop and a bottom sheet on the phone, with the project's stations and its
// latest public commits (or a note that there is no public repo).

const isDesktop = () => test.info().project.metadata.shell === "desktop";

const chip = (page: Page) =>
  page.getByRole("button", { name: werkbankChip, exact: true });
const bench = (page: Page) => page.getByRole("dialog", { name: "Werkbank" });

async function open(page: Page, url = "/?zeit=12:00") {
  await page.goto(url);
  if (isDesktop()) await chip(page).click();
  else await chip(page).tap();
  await expect(bench(page)).toBeVisible();
}

test.describe("Werkbank", { tag: "@mobile" }, () => {
  test("the live chip opens the stations of the current project", async ({
    page,
  }) => {
    await open(page);
    const dialog = bench(page);
    await expect(
      dialog.getByRole("heading", { name: "Werkbank" }),
    ).toBeFocused();

    const stations = dialog
      .getByRole("list", { name: "Stationen" })
      .getByRole("listitem");
    await expect(stations).toHaveCount(werkbank.stations.length);
    const states = stationStates(werkbank.stations);
    const now = states.indexOf("now");
    if (now >= 0) {
      await expect(stations.nth(now)).toHaveAttribute("aria-current", "step");
      await expect(stations.nth(now)).toContainText(
        werkbank.stations[now]!.label,
      );
      await expect(dialog).toContainText(
        `Station ${now + 1} von ${states.length}`,
      );
    }
    await expect(dialog.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      String(states.filter((s) => s === "done").length),
    );

    const notes = dialog.getByRole("region", { name: "Letzte Commits" });
    await expect(notes).toBeVisible();
    if (!werkbank.repo)
      await expect(notes).toContainText("Noch kein öffentliches Repo");
  });

  test("closes with Escape or Back and gives focus back to the chip", async ({
    page,
  }) => {
    await open(page);
    if (isDesktop()) {
      await page.keyboard.press("Escape");
    } else {
      await expect(bench(page)).toHaveAttribute("aria-modal", "true");
      await expect(page.locator("#main")).toHaveJSProperty("inert", true);
      // A bottom sheet, at most 85 % of the screen high.
      await expect
        .poll(async () => {
          const box = (await bench(page).boundingBox())!;
          return Math.round(box.y + box.height);
        })
        .toBe(page.viewportSize()!.height);
      // Glass budget (docs/MOBIL-FEINPLANUNG.md, section 8): at most 3 blurred elements.
      const blurred = await page.evaluate(
        () =>
          Array.from(document.querySelectorAll("*")).filter((el) => {
            const s = getComputedStyle(el);
            const bf =
              s.backdropFilter ||
              s.getPropertyValue("-webkit-backdrop-filter") ||
              "none";
            const r = el.getBoundingClientRect();
            return (
              bf !== "none" &&
              s.visibility !== "hidden" &&
              r.width > 0 &&
              r.bottom > 0 &&
              r.top < innerHeight
            );
          }).length,
      );
      expect(blurred).toBeLessThanOrEqual(3);
      await page.goBack();
      await expect(page).toHaveURL(/\/\?zeit=12:00$/);
    }
    await expect(bench(page)).toHaveCount(0);
    await expect(chip(page)).toBeFocused();
  });

  test("leads to the case study", async ({ page }) => {
    test.skip(!werkbank.caseStudy, "no case study");
    await open(page);
    const link = bench(page).getByRole("link", { name: "Case Study" });
    if (isDesktop()) await link.click();
    else await link.tap();
    await expect(page).toHaveURL(
      new RegExp(`/projekte/${werkbank.caseStudy}$`),
    );
    await expect(bench(page)).toHaveCount(0);
  });

  test(
    "is reachable by keyboard",
    {
      tag: "@browsers",
    },
    async ({ page, browserName }) => {
      test.skip(!isDesktop(), "keyboard on the desktop");
      await page.goto("/?zeit=12:00");
      await chip(page).focus();
      await page.keyboard.press("Enter");
      await expect(bench(page)).toBeVisible();
      // The first stop in the bench is its case study link.
      await page.keyboard.press(nextLinkKey(browserName));
      await expect(bench(page).locator(":focus")).toBeVisible();
    },
  );
});

test.describe("Werkbank contrast", () => {
  for (const phase of PHASES) {
    test(`AA and no axe findings at ${phase}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, phase === "night" ? "/?zeit=22:30" : "/?zeit=12:00");
      if (phase === "dawn" || phase === "dusk")
        await page.evaluate((p) => {
          document.documentElement.dataset.phase = p;
        }, phase);
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              (a) => a.effect?.getComputedTiming().iterations !== Infinity,
            )
            // A cancelled animation rejects; it is done all the same.
            .map((a) => a.finished.catch(() => undefined)),
        ),
      );
      const result = await axe(page).include('[data-win="werkbank"]').analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map(
          (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
        ),
      );
      expect(found).toEqual([]);
    });
  }
});
