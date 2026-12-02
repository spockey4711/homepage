import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

import { PHASES } from "../support/phases";

// Visual regression on the reference viewports (docs/QUALITAET.md, D5, D6 and D1): the
// whole start page in every day phase against a screenshot taken in CI's Playwright
// container. Catches what no rule names: a pixel off, an element cut, a column out of
// line, a phase that lost its glass. The first screen in every phase, the whole page by
// day. Fixed date and time, demo training data (CI has no Strava keys), animations
// stopped, the grain hidden (noise).
//
// The baselines are Linux screenshots from CI: a Mac renders fonts differently, so
// locally this spec skips itself. After an intended change, take new ones with the
// "Screenshots" workflow (docs/QUALITAET.md, "Visueller Regressionstest").

/** The reference viewports (docs/QUALITAET.md, "Referenz-Viewports"). */
const REFERENCE = [
  "mobile",
  "laptop-small",
  "laptop-short",
  "desktop",
  "monitor-fhd",
];

/** A fixed day: the sun times, and with them the clock in every phase, never move. */
const DAY = new Date("2026-06-21T10:00:00Z");

function zeitOn(phase: Phase): string {
  const sun = cologneClock.sunTimes(cologneClock.cologneDay(DAY));
  const min = {
    dawn: sun.rise + 10,
    day: 12 * 60,
    dusk: sun.set,
    night: 23 * 60,
  }[phase];
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Hides the grain for the screenshots: noise, and heavy to store. */
const STYLE = path.join(import.meta.dirname, "../support/screenshot.css");

async function ready(page: Page) {
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  // Every lazy picture decoded: scroll through once, then back to the top.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));
    }
    scrollTo({ top: 0, behavior: "instant" });
    // Capped: a picture that never comes into view (a closed sheet) never loads.
    await Promise.race([
      Promise.all(
        [...document.images].map((img) => img.decode().catch(() => {})),
      ),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  });
}

/** Shots of one page: the first screen in every phase, the whole page by day. */
async function shoot(page: Page, name: string, fullPage: boolean) {
  await expect(page).toHaveScreenshot(name, {
    fullPage,
    animations: "disabled",
    caret: "hide",
    stylePath: STYLE,
    // Anti-aliasing noise only; a cut word or a moved edge is more.
    maxDiffPixelRatio: 0.001,
  });
}

test.describe("visual regression", { tag: "@layout" }, () => {
  test.skip(
    () => !REFERENCE.includes(test.info().project.name),
    "reference viewports only",
  );
  test.skip(
    () => process.platform !== "linux",
    "baselines come from CI's Linux container",
  );

  for (const phase of PHASES) {
    test(`start page at ${phase}`, async ({ page }) => {
      await page.clock.setFixedTime(DAY);
      await page.goto(`/?zeit=${zeitOn(phase)}`);
      await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
      await ready(page);
      await shoot(page, `start-${phase}.png`, false);
      // The whole page once: every space, the Finder table, the windows' ends. Not in
      // every phase, a full page weighs some MB.
      if (phase === "day") await shoot(page, "start-full.png", true);
    });
  }
});
