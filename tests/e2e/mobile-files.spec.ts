import { expect, test, type Page } from "@playwright/test";

// Finder on mobile (docs/MOBIL-FEINPLANUNG.md, section 2): folded at first, folder tiles
// unfold their list, a tile for the time machine. Every entry within two taps. Counts come
// from the page, never from fixed numbers: the project list changes.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const tile = (page: Page, folder: string) =>
  page
    .locator(".f-tiles")
    .getByRole("button", { name: new RegExp(`^${folder}`) });

/** Entries of a folder, from the list itself. */
const rows = (page: Page, folder: string) =>
  page.locator(`.f-group:has(#fg-${folder}) .f-row`);

async function tapTile(page: Page, folder: string) {
  const t = tile(page, folder);
  await t.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await t.tap();
}

test.describe("Finder", { tag: "@mobile" }, () => {
  test("is folded, within its height budget", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".f-main")).toBeHidden();
    for (const folder of ["fertig", "archiv"])
      await expect(tile(page, folder)).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    test.skip(test.info().project.name !== "mobile", "budget at 390 x 844");
    const height = await page.locator("#dateien").evaluate((el) => {
      const top = parseFloat(getComputedStyle(el).paddingTop);
      return el.getBoundingClientRect().height - top;
    });
    expect(height).toBeLessThanOrEqual(240);
  });

  test("a folder tile unfolds its list, a second tap folds it", async ({
    page,
  }) => {
    await page.goto("/");
    for (const [folder, other] of [
      ["fertig", "archiv"],
      ["archiv", "fertig"],
    ] as const) {
      await tapTile(page, folder);
      await expect(tile(page, folder)).toHaveAttribute("aria-expanded", "true");
      const count = await rows(page, folder).count();
      expect(count).toBeGreaterThan(0);
      // The tile names the number of entries.
      await expect(tile(page, folder)).toHaveAccessibleName(
        `${folder} ${count} Projekte`,
      );
      // Second tap: every entry of the folder is there to see or open.
      for (let i = 0; i < count; i++)
        await expect(rows(page, folder).nth(i)).toBeVisible();
      await expect(rows(page, other).first()).toBeHidden();
    }
    await tapTile(page, "archiv");
    await expect(page.locator(".f-main")).toBeHidden();
  });

  test("a whole row opens its page", async ({ page }) => {
    await page.goto("/");
    await tapTile(page, "fertig");
    const row = rows(page, "fertig").filter({ hasText: "DevBlueprint" });
    await row.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    const box = (await row.boundingBox())!;
    // Tap the row's empty middle, not the name.
    await page.touchscreen.tap(box.x + box.width * 0.6, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/projekte\/devblueprint$/);
    await expect(
      page.getByRole("dialog", { name: "DevBlueprint" }),
    ).toBeVisible();
  });

  test("the browser tile opens the time machine", async ({ page }) => {
    await page.goto("/");
    await page
      .locator(".f-tiles")
      .getByRole("link", { name: /^Zeitmaschine, \d+ Versionen$/ })
      .tap();
    await expect(page).toHaveURL(/\/zeitmaschine$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Zeitmaschine" }),
    ).toBeVisible();
  });

  test("a Wohin hit in a folder unfolds it", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    const panel = page.getByRole("dialog", { name: "Wohin?" });
    await panel.getByRole("link", { name: /^Alle \d+ im Finder/ }).tap();
    await expect(panel).toBeHidden();
    await expect(tile(page, "fertig")).toHaveAttribute("aria-expanded", "true");
    await expect(rows(page, "fertig").first()).toBeInViewport();
  });

  test("shows every list without script", async ({ browser }) => {
    const context = await browser.newContext({
      ...test.info().project.use,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/");
    // Both folders show at once, each under its name (HOME-121).
    for (const folder of ["fertig", "archiv"]) {
      const heading = page.locator(`#fg-${folder}`);
      await expect(heading).toBeVisible();
      await expect(heading).toHaveText(folder);
      const first = rows(page, folder).first();
      await expect(first).toBeVisible();
      const [h, row] = await Promise.all([
        heading.boundingBox(),
        first.boundingBox(),
      ]);
      expect(h!.y + h!.height).toBeLessThanOrEqual(row!.y);
    }
    await context.close();
  });
});
