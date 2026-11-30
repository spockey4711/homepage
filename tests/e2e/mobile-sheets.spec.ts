import { expect, test, type Page } from "@playwright/test";

// Trash and "Über dieses System" on the phone (docs/MOBIL-FEINPLANUNG.md, section 6):
// the trash sits at the end of the page above the footer, the footer's OS line opens
// "Über dieses System". Both open as modal bottom sheets with a history entry.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const trashSheet = (page: Page) =>
  page.getByRole("dialog", { name: "Papierkorb" });
const systemSheet = (page: Page) =>
  page.getByRole("dialog", { name: "Über dieses System" });

async function toEnd(page: Page) {
  await page.goto("/?zeit=12:00");
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
}

async function expectSheet(page: Page, sheet: ReturnType<typeof trashSheet>) {
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("#main")).toHaveJSProperty("inert", true);
  // Anchored to the bottom edge, at most 85 % of the screen high.
  await expect
    .poll(async () => {
      const box = (await sheet.boundingBox())!;
      return Math.round(box.y + box.height);
    })
    .toBe(page.viewportSize()!.height);
  const box = (await sheet.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(
    page.viewportSize()!.height * 0.85 + 1,
  );
}

test.describe("sheets", { tag: "@mobile" }, () => {
  test("the trash at the end of the page opens a sheet, Back closes it", async ({
    page,
  }) => {
    await toEnd(page);
    const trash = page.getByRole("button", {
      name: /^Papierkorb, \d+ Objekte$/,
    });
    await expect(trash).toBeInViewport({ ratio: 1 });
    // Above the footer's section links.
    const trashBox = (await trash.boundingBox())!;
    const nav = (await page
      .getByRole("navigation", { name: "Bereiche" })
      .boundingBox())!;
    expect(trashBox.y + trashBox.height).toBeLessThanOrEqual(nav.y);

    const y = await page.evaluate(() => window.scrollY);
    const entries = await page.evaluate(() => history.length);
    await trash.tap();
    await expectSheet(page, trashSheet(page));
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);

    // "Leeren" is refused.
    await trashSheet(page)
      .getByRole("button", { name: "Papierkorb leeren" })
      .tap();
    await expect(trashSheet(page).getByRole("status")).toContainText(
      "Geht nicht",
    );

    await page.goBack();
    await expect(trashSheet(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/\?zeit=12:00$/);
    await expect(page.locator("#main")).toHaveJSProperty("inert", false);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await expect(trash).toBeFocused();
  });

  test("the X and the scrim close it through history", async ({ page }) => {
    await toEnd(page);
    const trash = page.getByRole("button", { name: /^Papierkorb, / });
    const entries = await page.evaluate(() => history.length);

    await trash.tap();
    await trashSheet(page)
      .getByRole("button", { name: "Papierkorb schließen" })
      .tap();
    await expect(trashSheet(page)).toHaveCount(0);
    // Closed by going back: the entry is no longer the current one.
    expect(await page.evaluate(() => history.state?.__ywLayer)).toBeUndefined();

    await trash.tap();
    await expect(trashSheet(page)).toBeVisible();
    await page.locator(".fwin-scrim").tap({ position: { x: 20, y: 20 } });
    await expect(trashSheet(page)).toHaveCount(0);
    expect(await page.evaluate(() => history.state?.__ywLayer)).toBeUndefined();
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);
  });

  test("the footer's OS line opens Über dieses System with the kernel", async ({
    page,
  }) => {
    await toEnd(page);
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: /ywOS 1\.0 · personal runtime/ })
      .tap();
    const sheet = systemSheet(page);
    await expectSheet(page, sheet);
    await expect(sheet).toContainText("Wünkernel 1.0");
    // No windows on the phone: neither their count nor "Fenster anordnen".
    await expect(sheet.getByText("Fenster", { exact: true })).toBeHidden();
    await expect(
      sheet.getByRole("button", { name: "Fenster anordnen" }),
    ).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("from Wohin the sheet takes over the panel's history entry", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    const entries = await page.evaluate(() => history.length);
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    await page
      .getByRole("dialog", { name: "Wohin?" })
      .getByRole("button", { name: "Über ywOS" })
      .tap();
    await expectSheet(page, systemSheet(page));
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);
    // One Back closes the sheet and leaves the page, not the panel.
    await page.goBack();
    await expect(systemSheet(page)).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeHidden();
    await expect(page).toHaveURL(/\/\?zeit=12:00$/);
  });

  test("focus returns to the pill even when the opening commit forces a layout", async ({
    page,
  }) => {
    // Anything that measures while React inserts the sheet (a layout effect calling
    // getBoundingClientRect, say) makes Chrome apply the rule that hides the focused
    // pill and blur it before the sheet notes where focus came from.
    await page.addInitScript(() => {
      const measure = (node: Node) => {
        if (
          node instanceof Element &&
          (node.matches(".fwin-sheet") || node.querySelector(".fwin-sheet"))
        )
          document.body.getBoundingClientRect();
      };
      const insertBefore = Node.prototype.insertBefore;
      Node.prototype.insertBefore = function <T extends Node>(
        this: Node,
        node: T,
        child: Node | null,
      ): T {
        const done = insertBefore.call(this, node, child) as T;
        measure(node);
        return done;
      };
      const appendChild = Node.prototype.appendChild;
      Node.prototype.appendChild = function <T extends Node>(
        this: Node,
        node: T,
      ): T {
        const done = appendChild.call(this, node) as T;
        measure(node);
        return done;
      };
    });
    await page.goto("/?zeit=12:00");
    const pill = page.getByRole("button", { name: /^ywOS, Wohin\?/ });
    await pill.tap();
    await page
      .getByRole("dialog", { name: "Wohin?" })
      .getByRole("button", { name: "Über ywOS" })
      .tap();
    await expect(systemSheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(systemSheet(page)).toHaveCount(0);
    await expect(pill).toBeFocused();
  });

  test("an old site from the trash replaces the sheet, Back leads home", async ({
    page,
  }) => {
    await toEnd(page);
    await page.getByRole("button", { name: /^Papierkorb, / }).tap();
    await trashSheet(page)
      .getByRole("link", { name: "Öffnen (Portfolio2)" })
      .tap();
    await expect(page).toHaveURL(/\/zeitmaschine\/pressroom$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/\?zeit=12:00$/);
    await expect(trashSheet(page)).toHaveCount(0);
  });

  test("Wohin's Zeitmaschine is the page, not a window", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    await page
      .getByRole("dialog", { name: "Wohin?" })
      .getByRole("link", { name: "Zeitmaschine" })
      .tap();
    await expect(page).toHaveURL(/\/zeitmaschine$/);
    await expect(
      page.getByRole("dialog", { name: "Zeitmaschine" }),
    ).toHaveCount(0);
  });
});
