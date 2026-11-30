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
  test("shows name, facts and pill without scrolling and without overlap", async ({
    page,
  }) => {
    const { width, height } = page.viewportSize()!;
    test.skip(width >= 600 || height < 600, "portrait phones");
    await page.goto("/?zeit=12:00");
    const name = await box(page, "#name-h");
    const facts = await box(page, ".space-start .facts");
    const pill = await box(page, ".shell-mobile .pill");
    for (const b of [name, facts, pill]) {
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(height);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
    expect(name.y + name.height).toBeLessThanOrEqual(facts.y);
    expect(facts.y + facts.height).toBeLessThanOrEqual(pill.y);
    // The name starts near the top, not below a full-height hero.
    expect(name.y).toBeLessThan(140);
  });

  test("keeps the desktop chips, buttons and icons off the phone", async ({
    page,
  }) => {
    await page.goto("/");
    // Of the chips only the live one comes along: it opens the workbench.
    const chips = page.locator(".space-start .chips > li");
    for (const li of await chips.all()) {
      if (await li.evaluate((el) => el.classList.contains("chips-live")))
        await expect(li).toBeVisible();
      else await expect(li).toBeHidden();
    }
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
    const measure = async (javaScriptEnabled: boolean) => {
      const context = await browser.newContext({ ...use, javaScriptEnabled });
      const page = await context.newPage();
      await page.goto("/?zeit=12:00");
      if (javaScriptEnabled)
        await expect(page.getByTestId("here-clock")).toHaveText("12:00");
      else await expect(page.getByTestId("here-clock")).toHaveText("--:--");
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
