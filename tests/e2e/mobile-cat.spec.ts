import { expect, test } from "@playwright/test";

// The cat on the phone (docs/MOBIL-FEINPLANUNG.md, section 6): only on visible places,
// a tap never scrolls. Where exactly it starts (hero) follows with task 12.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

test.describe("cat", { tag: "@mobile" }, () => {
  test("starts in the first viewport, clear of the pill", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    const cat = page.getByTestId("cat");
    await expect(cat).toBeInViewport({ ratio: 1 });
    const c = (await cat.boundingBox())!;
    const pill = (await page.locator(".pill-nav").boundingBox())!;
    expect(c.y + c.height).toBeLessThanOrEqual(pill.y);
  });

  test("a tap never scrolls the page", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    const cat = page.getByTestId("cat");
    await expect(cat.locator(".cat-say")).toHaveText("miau");
    await cat.tap();
    // Longer than the jump delay and the 640 ms jump.
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByTestId("cat")).toBeInViewport({ ratio: 1 });
  });
});
