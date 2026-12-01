import { expect, test, type Page } from "@playwright/test";

// Compact hero (docs/MOBIL-FEINPLANUNG.md, sections 1 and 2): the 5-second test and a
// clock that does not shift anything.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

async function box(page: Page, selector: string) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`${selector} is not rendered`);
  return b;
}

test.describe("hero", { tag: "@mobile" }, () => {
  test("shows name, positioning line, chips and pill without scrolling or overlap", async ({
    page,
  }) => {
    const { width, height } = page.viewportSize()!;
    test.skip(width >= 600 || height < 600, "portrait phones");
    await page.goto("/?zeit=12:00");
    const name = await box(page, "#name-h");
    const positioning = await box(page, ".space-start .positioning");
    const chips = await box(page, ".space-start .chips");
    const pill = await box(page, ".shell-mobile .pill");
    for (const b of [name, positioning, chips, pill]) {
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(height);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
    expect(name.y + name.height).toBeLessThanOrEqual(positioning.y);
    expect(positioning.y + positioning.height).toBeLessThanOrEqual(chips.y);
    expect(chips.y + chips.height).toBeLessThanOrEqual(pill.y);
    // The name starts near the top, not below a full-height hero.
    expect(name.y).toBeLessThan(140);
  });

  test("keeps study and job chips, leaves buttons and icons off the phone", async ({
    page,
  }) => {
    await page.goto("/");
    // Study and job stay visible under the positioning line; "Köln" is left out, the
    // clock chip above the name already says it.
    const chips = page.locator(".space-start .chips");
    await expect(chips.getByText(/^B\.Sc\. /)).toBeVisible();
    await expect(chips.getByText(/^IW seit /)).toBeVisible();
    await expect(chips.locator(".chips-live")).toBeVisible();
    await expect(chips.getByText("Köln", { exact: true })).toBeHidden();
    for (const selector of [
      ".space-start .actions",
      ".space-start .icons",
      '[data-win="monitor"]',
    ])
      await expect(page.locator(selector)).toBeHidden();
    await expect(page.locator(".here")).toBeVisible();
  });

  test("the clock does not move anything when it starts", async ({
    browser,
  }) => {
    const use = test.info().project.use;
    // Before hydration the chip holds "--:--": the <head> script has run (without any
    // script the chip steps aside, docs/adr/0010), the app code has not.
    const measure = async (hydrated: boolean) => {
      const context = await browser.newContext(use);
      const page = await context.newPage();
      if (!hydrated)
        await page.route("**/_next/static/chunks/**/*.js", (route) =>
          route.abort(),
        );
      await page.goto("/?zeit=12:00");
      await expect(page.getByTestId("here-clock")).toHaveText(
        hydrated ? "12:00" : "--:--",
      );
      const chip = await box(page, ".here");
      const name = await box(page, "#name-h");
      await context.close();
      return { chip, name };
    };
    const before = await measure(false);
    const after = await measure(true);
    expect(after.chip.width).toBeCloseTo(before.chip.width, 0);
    expect(after.chip.height).toBeCloseTo(before.chip.height, 0);
    expect(after.name.y).toBeCloseTo(before.name.y, 0);
  });

  test("names the phase of the day", async ({ page }) => {
    await page.goto("/?zeit=22:30");
    await expect(page.locator(".here")).toContainText("Köln 22:30");
    await expect(page.locator(".here-phase > :visible")).toHaveText("Nacht");
  });
});
