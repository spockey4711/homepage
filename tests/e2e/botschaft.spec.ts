import { expect, test, type Locator, type Page } from "@playwright/test";

// QUALITAET.md K4 on the desktop: without a click and without scrolling, the first
// viewport says who Yannik is (name and positioning line) and offers a way to reach
// him, on every desktop reference viewport. The phone has tests/e2e/mobile-hero.spec.ts.

const REFERENCE = ["laptop-small", "laptop-short", "desktop", "monitor-fhd"];

/**
 * The element lies fully inside the viewport and nothing covers it: the topmost
 * element at its edges and centre belongs to it.
 */
async function expectFullyVisible(page: Page, target: Locator, what: string) {
  await expect(target, what).toBeVisible();
  const box = await target.boundingBox();
  expect(box, what).not.toBeNull();
  const { width, height } = page.viewportSize()!;
  expect(box!.x, `${what}: left edge`).toBeGreaterThanOrEqual(0);
  expect(box!.y, `${what}: top edge`).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, `${what}: right edge`).toBeLessThanOrEqual(width);
  expect(box!.y + box!.height, `${what}: bottom edge`).toBeLessThanOrEqual(
    height,
  );
  const covered = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    // The ends of the vertical middle line (clear of rounded corners), top, bottom and
    // centre.
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const end = Math.min(r.height / 2, r.width / 4);
    const points: [number, number][] = [
      [r.left + end, cy],
      [r.right - end, cy],
      [cx, r.top + 2],
      [cx, r.bottom - 2],
      [cx, cy],
    ];
    return points
      .map(([x, y]) => document.elementFromPoint(x, y))
      .filter((hit) => !hit || !(el === hit || el.contains(hit)))
      .map((hit) => hit?.className ?? "nothing");
  });
  expect(covered, `${what}: covered by`).toEqual([]);
}

test.describe("first viewport on the desktop", { tag: "@layout" }, () => {
  test.beforeEach(() => {
    test.skip(
      !REFERENCE.includes(test.info().project.name),
      "desktop reference viewports",
    );
  });

  test("shows name, positioning line and a contact link without scrolling", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    // The boot screen is gone and nothing has scrolled.
    await expect(page.locator("#name-h")).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBe(0);

    const start = page.locator(".space-start");
    await expectFullyVisible(page, page.locator("#name-h"), "name");
    await expectFullyVisible(
      page,
      start.locator(".positioning"),
      "positioning line",
    );
    const contact = start.getByRole("link", { name: "Kontakt", exact: true });
    await expect(contact).toHaveAttribute("href", "#kontakt");
    await expectFullyVisible(page, contact, "contact link");
  });

  test("the contact link leads to the contact details in one click", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await page
      .locator(".space-start")
      .getByRole("link", { name: "Kontakt", exact: true })
      .click();
    const mail = page.locator("#kontakt .contact a[href^='mailto:']").first();
    await expect(mail).toBeInViewport();
  });
});
