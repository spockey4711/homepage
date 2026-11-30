import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

// Glass budget, wallpaper and fallbacks on the phone (docs/MOBIL-FEINPLANUNG.md,
// section 8): at most 3 elements with backdrop-filter in view, a wallpaper without
// filter: blur, dense glass without backdrop-filter or with less transparency, and AA
// contrast in every day phase.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

/** Elements with a backdrop-filter that are visible in the viewport right now. */
function blurredInView(page: Page) {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll("*")).filter((el) => {
        const s = getComputedStyle(el);
        const bf =
          s.backdropFilter ||
          s.getPropertyValue("-webkit-backdrop-filter") ||
          "none";
        if (bf === "none" || s.visibility === "hidden") return false;
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight
        );
      }).length,
  );
}

/** A minute of today that lies in the given day phase in Cologne. */
function minuteIn(phase: Phase): string {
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

test.describe("glass", { tag: "@mobile" }, () => {
  test("at most 3 blurred elements in view while scrolling", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    const step = page.viewportSize()!.height / 2;
    for (let y = 0; y < height; y += step) {
      await page.evaluate(
        (top) => window.scrollTo({ top, behavior: "instant" }),
        y,
      );
      expect(await blurredInView(page), `at ${y}px`).toBeLessThanOrEqual(3);
    }
  });

  test("at most 3 blurred elements with Wohin, a sheet or a case study open", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeVisible();
    expect(await blurredInView(page)).toBeLessThanOrEqual(3);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeHidden();

    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page.getByRole("button", { name: /^Papierkorb, / }).tap();
    await expect(
      page.getByRole("dialog", { name: "Papierkorb" }),
    ).toBeVisible();
    expect(await blurredInView(page)).toBeLessThanOrEqual(3);
    await page.goBack();

    await page.goto("/");
    await page.locator('[data-win="fuelivo"] .case-link').tap();
    const cs = page.getByRole("dialog", { name: "Fuelivo" });
    await expect(cs).toBeVisible();
    await cs.evaluate((el) => el.scrollTo({ top: 400, behavior: "instant" }));
    expect(await blurredInView(page)).toBeLessThanOrEqual(3);
  });

  test("the wallpaper has no blur filter", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    const filters = await page
      .locator(".blob")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).filter));
    expect(filters.length).toBeGreaterThan(0);
    expect(new Set(filters)).toEqual(new Set(["none"]));
  });

  test("less transparency: no backdrop-filter, dense glass", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "media emulation through CDP");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await page.goto("/?zeit=12:00");
    expect(await blurredInView(page)).toBe(0);
    const glass = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement);
      return [
        s.getPropertyValue("--glass"),
        s.getPropertyValue("--glass-strong"),
      ];
    });
    expect(glass[0]).toBe(glass[1]);
  });

  test("reduced motion: sheets fade instead of rising", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?zeit=12:00");
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page.getByRole("button", { name: /^Papierkorb, / }).tap();
    const sheet = page.getByRole("dialog", { name: "Papierkorb" });
    await expect(sheet).toBeVisible();
    expect(
      await sheet.evaluate((el) => getComputedStyle(el).animationName),
    ).not.toBe("sheet-in");
    await page.goBack();
    await expect(sheet).toHaveCount(0);
  });
});

test.describe("contrast", { tag: "@mobile" }, () => {
  for (const phase of ["dawn", "day", "dusk", "night"] as const) {
    test(`AA in the ${phase} phase`, async ({ page }) => {
      await page.goto(`/?zeit=${minuteIn(phase)}`);
      await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
      // Every rule, not only contrast: label-content-name-mismatch on the pill and
      // the Finder's time machine link went unnoticed while this checked contrast only.
      const result = await new AxeBuilder({ page }).analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map(
          (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
        ),
      );
      expect(found).toEqual([]);
    });
  }
});
