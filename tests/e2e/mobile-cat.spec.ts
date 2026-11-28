import { expect, test, type Page } from "@playwright/test";

// The cat on the phone (docs/MOBIL-FEINPLANUNG.md, section 6): it starts on the ledge
// right of the clock chip in the hero, jumps only onto fully visible places (the hero and
// the tabs of the cards), never sits behind the pill, a tap never scrolls, and at night
// it sleeps instead of jumping.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const cat = (page: Page) => page.getByTestId("cat");
const perch = (page: Page) =>
  cat(page).locator("xpath=ancestor::*[@data-win][1]");

async function clearOfPill(page: Page) {
  const c = (await cat(page).boundingBox())!;
  const pill = (await page.locator(".pill-nav").boundingBox())!;
  const apart =
    c.y + c.height <= pill.y ||
    c.y >= pill.y + pill.height ||
    c.x + c.width <= pill.x ||
    c.x >= pill.x + pill.width;
  expect(apart, "cat clear of the pill").toBe(true);
}

test.describe("cat", { tag: "@mobile" }, () => {
  test("starts right of the clock chip, in the first viewport", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await expect(perch(page)).toHaveAttribute("data-win", "welcome");
    await expect(cat(page)).toBeInViewport({ ratio: 1 });
    const c = (await cat(page).boundingBox())!;
    const chip = (await page.locator(".here").boundingBox())!;
    // Beside the chip, standing on the same line as its bottom edge.
    expect(c.x).toBeGreaterThanOrEqual(chip.x + chip.width);
    expect(c.x - (chip.x + chip.width)).toBeLessThan(24);
    expect(Math.abs(c.y + c.height - (chip.y + chip.height))).toBeLessThan(2);
    await clearOfPill(page);
  });

  test("a tap jumps onto a visible tab and never scrolls", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    await expect(cat(page).locator(".cat-say")).toHaveText("miau");
    // Short landscape phones show no tab in the first viewport: there the cat stays.
    const tabInView = await page.evaluate(() => {
      const r = document
        .querySelector(".win-proj .win-meta")!
        .getBoundingClientRect();
      const pill = document.querySelector(".pill-nav")!.getBoundingClientRect();
      return r.top - 36 > 0 && r.bottom < pill.top;
    });
    await cat(page).tap();
    if (tabInView) {
      await expect(perch(page)).not.toHaveAttribute("data-win", "welcome");
    }
    // Longer than the jump delay and the 640 ms jump.
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(cat(page)).toBeInViewport({ ratio: 1 });
    await clearOfPill(page);
    // On a card it sits on the tab, not somewhere on the card.
    const onPlace = await cat(page).evaluate((el) =>
      el.parentElement!.matches(".win-meta, .win-bar"),
    );
    expect(onPlace).toBe(true);
  });

  test("never jumps onto a tab behind the pill", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    // Onto a card first, then scroll the next tab that lines up with the pill behind it
    // while the cat's tab stays in view: the cat must not pick the hidden one.
    await cat(page).tap();
    await page.waitForTimeout(1200);
    const on = await perch(page).getAttribute("data-win");
    test.skip(on === "welcome", "no tab in the first viewport");
    const hidden = await page.evaluate((own) => {
      const tab = (id: string) =>
        document
          .querySelector(`[data-win="${id}"] .win-meta`)!
          .getBoundingClientRect();
      const pill = document.querySelector(".pill-nav")!.getBoundingClientRect();
      const next = Array.from(
        document.querySelectorAll<HTMLElement>(".win-proj"),
      ).find((w) => {
        const t = tab(w.dataset.win!);
        const seat = w
          .querySelector(".win-meta :is(.cat, .cat-seat)")!
          .getBoundingClientRect();
        // Below the pill now and across its width, so scrolling puts it behind.
        return (
          t.top > pill.top - 10 && t.left < pill.right && seat.right > pill.left
        );
      });
      if (!next) return null;
      const by = tab(next.dataset.win!).top - (pill.top + 10);
      if (tab(own).top - by - 36 <= 0) return null;
      window.scrollBy({ top: by, behavior: "instant" });
      return next.dataset.win!;
    }, on!);
    test.skip(!hidden, "both tabs do not fit into this viewport");
    const y = await page.evaluate(() => window.scrollY);
    await cat(page).tap();
    await page.waitForTimeout(1200);
    await expect(perch(page)).not.toHaveAttribute("data-win", hidden!);
    await expect(cat(page)).toBeInViewport({ ratio: 1 });
    await clearOfPill(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });

  test("sleeps at night and does not jump", async ({ page }) => {
    await page.goto("/?zeit=23:30");
    await expect(cat(page)).toHaveAccessibleName("Katze. Schläft gerade.");
    const before = (await cat(page).boundingBox())!;
    await cat(page).tap();
    await page.waitForTimeout(1200);
    await expect(perch(page)).toHaveAttribute("data-win", "welcome");
    const after = (await cat(page).boundingBox())!;
    expect(after.x).toBe(before.x);
    expect(after.y).toBe(before.y);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
