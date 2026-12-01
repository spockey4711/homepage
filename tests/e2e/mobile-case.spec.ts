import { expect, test, type Locator, type Page } from "@playwright/test";

// Case study on mobile (docs/MOBIL-FEINPLANUNG.md, section 5): full screen and modal,
// grows out of its card, "Zurück" in place of the ywOS pill, "Nächstes Projekt", and
// "Übersicht" on the server-rendered page.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const pill = (page: Page) =>
  page.getByRole("button", { name: /^ywOS, Wohin\? Aktuell: / });

/** Taps the picture of a work card (it lies under the stretched case study link). */
async function tapCard(page: Page, slug: string) {
  const shot = page.locator(`[data-win="${slug}"] .shot`);
  await shot.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const box = (await shot.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function expectThumbZone(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  const { height } = page.viewportSize()!;
  expect(box.y + box.height / 2).toBeGreaterThanOrEqual(0.66 * height);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
}

test.describe("case study", { tag: "@mobile" }, () => {
  test("opens full screen and modal, Zurück replaces the pill", async ({
    page,
  }) => {
    await page.goto("/");
    await tapCard(page, "fuelivo");
    const win = page.getByRole("dialog", { name: "Fuelivo" });
    await expect(win).toBeVisible();
    await expect(win).toHaveAttribute("aria-modal", "true");
    await expect(win.getByRole("heading", { name: "Fuelivo" })).toBeFocused();

    const box = (await win.boundingBox())!;
    const { width, height } = page.viewportSize()!;
    expect(box).toEqual({ x: 0, y: 0, width, height });
    expect(
      await page.locator("#main").evaluate((el: HTMLElement) => el.inert),
    ).toBe(true);
    await expect(pill(page)).toBeHidden();
    const back = win.getByRole("button", { name: "Zurück" });
    await expect(back).toBeVisible();
    await expectThumbZone(page, back);
  });

  test("Zurück leads home at the same scroll position, focus on the card", async ({
    page,
  }) => {
    await page.goto("/");
    await tapCard(page, "devblueprint");
    const before = await page.evaluate(() => window.scrollY);
    const win = page.getByRole("dialog", { name: "DevBlueprint" });
    await expect(win).toBeVisible();
    await win.getByRole("button", { name: "Zurück" }).tap();
    await expect(page).toHaveURL(/\/$/);
    await expect(win).toHaveCount(0);
    expect(
      Math.abs((await page.evaluate(() => window.scrollY)) - before),
    ).toBeLessThanOrEqual(2);
    await expect(
      page.getByRole("link", { name: "DevBlueprint, Case Study" }),
    ).toBeFocused();
    expect(
      await page.locator("#main").evaluate((el: HTMLElement) => el.inert),
    ).toBe(false);
    await expect(pill(page)).toBeVisible();
  });

  test("Back closes at once, Forward reopens without an animation of its own", async ({
    page,
  }) => {
    await page.goto("/");
    await tapCard(page, "fuelivo");
    const win = page.getByRole("dialog", { name: "Fuelivo" });
    await expect(win).toBeVisible();
    await page.goBack();
    await expect(win).toHaveCount(0);
    await expect(pill(page)).toBeVisible();

    await page.goForward();
    await expect(win).toBeVisible();
    // The system animates history navigation (e.g. the iOS edge swipe): no second morph.
    expect(await win.evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test("Nächstes Projekt takes the place of the current one, Back leads home", async ({
    page,
  }) => {
    await page.goto("/");
    await tapCard(page, "fuelivo");
    const first = page.getByRole("dialog", { name: "Fuelivo" });
    await expect(first).toBeVisible();
    const next = first.getByRole("link", { name: /^Nächstes Projekt/ });
    await next.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await next.tap();
    await expect(page).toHaveURL(/\/projekte\/devblueprint$/);
    const second = page.getByRole("dialog", { name: "DevBlueprint" });
    await expect(second).toBeVisible();
    // A new case study starts at the top.
    expect(await second.evaluate((el) => el.scrollTop)).toBe(0);

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(second).toHaveCount(0);
  });

  test("the page on direct visit offers Übersicht where the pill sits", async ({
    page,
  }) => {
    await page.goto("/projekte/micro-pad");
    await expect(pill(page)).toBeHidden();
    const overview = page.getByRole("link", { name: "Übersicht" });
    await expect(overview).toHaveAttribute("href", "/#arbeit");
    await expectThumbZone(page, overview);
    await expect(
      page.getByRole("link", { name: /^Nächstes Projekt/ }),
    ).toHaveAttribute("href", "/projekte/iw-patentdaten");

    await overview.tap();
    await expect(page).toHaveURL(/\/#arbeit$/);
    await expect(pill(page)).toBeVisible();
  });
});
