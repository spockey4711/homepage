import { expect, test, type Page } from "@playwright/test";

// Mobile navigation: ywOS pill and "Wohin?" (docs/MOBIL-FEINPLANUNG.md, section 4).
// Runs in every mobile project (@mobile); touch via tap().

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const pill = (page: Page) =>
  page.getByRole("button", { name: /^ywOS, Wohin\? Aktuell: / });
const panel = (page: Page) => page.getByRole("dialog", { name: "Wohin?" });

async function openPanel(page: Page) {
  await pill(page).tap();
  await expect(panel(page)).toBeVisible();
}

test.describe("ywOS pill", { tag: "@mobile" }, () => {
  test("replaces menu bar and dock and sits in the thumb zone", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".menubar:visible, .dock:visible")).toHaveCount(
      0,
    );
    await expect(pill(page)).toHaveAccessibleName(
      "ywOS, Wohin? Aktuell: Start",
    );
    // Loading the page leaves focus alone.
    await expect(pill(page)).not.toBeFocused();
    const box = (await pill(page).boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(box.y + box.height / 2).toBeGreaterThanOrEqual(0.66 * vh);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  });

  test("names the section in view", async ({ page }) => {
    await page.goto("/");
    await page.locator("#dateien").scrollIntoViewIfNeeded();
    await expect(pill(page)).toHaveAccessibleName(
      "ywOS, Wohin? Aktuell: Dateien",
    );
  });

  test("is replaced by the footer links without script", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      ...test.info().project.use,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".pill")).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Bereiche" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link")).toHaveText([
      "Start",
      "Arbeit",
      "Dateien",
      "Über mich",
      "Kontakt",
    ]);
    await context.close();
  });
});

test.describe("Wohin panel", { tag: "@mobile" }, () => {
  test("opens on a history layer that Back closes", async ({ page }) => {
    await page.goto("/");
    const before = await page.evaluate(() => history.length);
    await openPanel(page);
    await expect(pill(page)).toHaveAttribute("aria-expanded", "true");
    // Touch: focus on the title, so no keyboard pops up.
    await expect(
      panel(page).getByRole("heading", { name: "Wohin?" }),
    ).toBeFocused();
    expect(await page.evaluate(() => history.length)).toBe(before + 1);
    await expect(
      panel(page).getByRole("link", { name: "Start" }),
    ).toHaveAttribute("aria-current", "location");

    await page.goBack();
    await expect(panel(page)).toBeHidden();
    await expect(pill(page)).toBeFocused();
    await expect(page).toHaveURL(/\/$/);
  });

  test("closes with X, Escape and a tap on the scrim", async ({ page }) => {
    await page.goto("/");
    const layer = () =>
      page.evaluate(() => "__ywLayer" in (history.state ?? {}));

    await openPanel(page);
    await panel(page).getByRole("button", { name: "Schließen" }).tap();
    await expect(panel(page)).toBeHidden();
    expect(await layer()).toBe(false);

    await openPanel(page);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    expect(await layer()).toBe(false);

    await openPanel(page);
    await page.touchscreen.tap(8, 8);
    await expect(panel(page)).toBeHidden();
    expect(await layer()).toBe(false);
  });

  test("fits a phone without scrolling", async ({ page }) => {
    test.skip(test.info().project.name !== "mobile", "390 x 844 only");
    await page.goto("/");
    await openPanel(page);
    const list = panel(page).locator(".wohin-list");
    const { scroll, client } = await list.evaluate((el) => ({
      scroll: el.scrollHeight,
      client: el.clientHeight,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
  });

  test("jumps to a section and focuses its heading", async ({ page }) => {
    await page.goto("/");
    await openPanel(page);
    await panel(page).getByRole("link", { name: "Dateien" }).tap();
    await expect(panel(page)).toBeHidden();
    const heading = page.locator("#dateien-h");
    await expect(heading).toBeFocused();
    await expect
      .poll(() => heading.evaluate((el) => el.getBoundingClientRect().top))
      .toBeLessThan(100);
    expect(
      await page.evaluate(() => "__ywLayer" in (history.state ?? {})),
    ).toBe(false);
  });

  test("opens a case study in place of the panel, Back leads home", async ({
    page,
  }) => {
    await page.goto("/");
    await openPanel(page);
    await panel(page)
      .getByRole("link", { name: /^Fuelivo/ })
      .tap();
    await expect(page).toHaveURL(/\/projekte\/fuelivo$/);
    await expect(page.getByRole("dialog", { name: "Fuelivo" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("dialog", { name: "Fuelivo" })).toHaveCount(0);
    await expect(panel(page)).toBeHidden();
  });

  test("opens the programs", async ({ page }) => {
    await page.goto("/");
    await openPanel(page);
    await panel(page).getByRole("button", { name: "Papierkorb" }).tap();
    await expect(
      page.getByRole("dialog", { name: "Papierkorb" }),
    ).toBeVisible();
    await expect(panel(page)).toBeHidden();
  });
});

test.describe("Wohin search", { tag: "@mobile" }, () => {
  async function search(page: Page, query: string) {
    await openPanel(page);
    const field = panel(page).getByRole("searchbox", {
      name: "Projekte und Bereiche durchsuchen",
    });
    await field.tap();
    await field.fill(query);
    return field;
  }

  test("finds without diacritics and highlights the match", async ({
    page,
  }) => {
    await page.goto("/");
    await search(page, "uber");
    const hits = panel(page).getByRole("list", { name: "Treffer" });
    await expect(hits.getByRole("listitem")).toHaveCount(2);
    await expect(hits.locator("mark").first()).toHaveText("Über");
    await expect(panel(page).getByRole("status")).toHaveText("2 Treffer");
  });

  test("says when nothing matches", async ({ page }) => {
    await page.goto("/");
    await search(page, "qqq");
    await expect(panel(page)).toContainText("Nichts gefunden für „qqq“.");
    await expect(panel(page).getByRole("status")).toHaveText("Keine Treffer");
  });

  test("fuel and Enter open Fuelivo, Back leads home", async ({ page }) => {
    await page.goto("/");
    await search(page, "fuel");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/projekte\/fuelivo$/);
    await expect(page.getByRole("dialog", { name: "Fuelivo" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("dialog", { name: "Fuelivo" })).toHaveCount(0);
    await expect(panel(page)).toBeHidden();
  });

  test("arrow keys walk the hits, Escape clears before it closes", async ({
    page,
  }) => {
    await page.goto("/");
    const field = await search(page, "o");
    await page.keyboard.press("ArrowDown");
    const items = panel(page).locator(".w-item");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(field).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(field).toHaveValue("");
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
  });

  test("the field does not zoom and stays in view", async ({ page }) => {
    await page.goto("/");
    const field = await search(page, "a");
    const size = await field.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    expect(size).toBeGreaterThanOrEqual(16);
    await expect(field).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(
      1,
    );
  });
});
