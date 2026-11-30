import { expect, test, type Locator, type Page } from "@playwright/test";

// Folding a window (the coral button in its title bar) keeps the title bar where it is:
// only the body folds away below it and unfolds below it again. The button stays under
// the pointer, so it can be clicked again and again in place. The window keeps its place
// on the desk, so the windows around it stay put as well.

const desktopOnly = () =>
  test.skip(test.info().project.name !== "desktop", "desktop shell only");

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Waits until every finite animation inside the window has ended. */
async function settled(win: Locator) {
  await win.evaluate(async (el) => {
    // Two frames: a class change starts its transitions on the next style pass.
    for (let i = 0; i < 2; i++)
      await new Promise((r) => requestAnimationFrame(r));
    const running = document
      .getAnimations()
      .filter((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        const end = a.effect?.getComputedTiming().endTime;
        return target && el.contains(target) && end !== Infinity;
      })
      .map((a) => a.finished.catch(() => undefined));
    await Promise.all(running);
  });
}

async function boxOf(loc: Locator): Promise<Box> {
  const box = await loc.boundingBox();
  if (!box) throw new Error("not rendered");
  return box;
}

function expectSameBox(actual: Box, expected: Box, what: string) {
  for (const k of ["x", "y", "width", "height"] as const)
    expect(
      Math.abs(actual[k] - expected[k]),
      `${what}: ${k} moved from ${expected[k]} to ${actual[k]}`,
    ).toBeLessThanOrEqual(1);
}

/** Folds and unfolds one window with two clicks at the very same point. */
async function foldInPlace(page: Page, id: string) {
  const win = page.locator(`[data-win="${id}"]`);
  const bar = win.locator(":scope > .win-bar");
  const button = bar.locator(".shade");
  const body = win.locator(":scope > .win-body");

  await bar.scrollIntoViewIfNeeded();
  await button.hover();
  await settled(win);
  const others = await barTops(page, id);
  const bar0 = await boxOf(bar);
  const button0 = await boxOf(button);
  const x = button0.x + button0.width / 2;
  const y = button0.y + button0.height / 2;

  await page.mouse.click(x, y);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await settled(win);
  await expect(body).toBeHidden();
  expectSameBox(await boxOf(bar), bar0, `${id} title bar after folding`);
  expectSameBox(await boxOf(button), button0, `${id} button after folding`);
  expect(await barTops(page, id), `others while ${id} is folded`).toEqual(
    others,
  );

  // Same point again: the button is still there.
  await page.mouse.click(x, y);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await settled(win);
  await expect(body).toBeVisible();
  expectSameBox(await boxOf(bar), bar0, `${id} title bar after unfolding`);
  expectSameBox(await boxOf(button), button0, `${id} button after unfolding`);
}

/** Page positions of every other window's title bar, rounded to whole pixels. */
async function barTops(page: Page, except: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll<HTMLElement>(".win[data-win]")]
        .filter((w) => w.dataset.win !== id)
        .map((w) => {
          const r = w.querySelector(".win-bar")!.getBoundingClientRect();
          return `${w.dataset.win} ${Math.round(r.left)},${Math.round(r.top + scrollY)}`;
        }),
    except,
  );
}

async function windowIds(page: Page): Promise<string[]> {
  return page
    .locator(".win[data-win]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-win")!));
}

for (const motion of ["reduce", "no-preference"] as const) {
  for (const [width, height] of [
    [1440, 900],
    [1200, 800],
  ] as const) {
    test(`folding keeps the title bar in place (${width}x${height}, motion ${motion})`, async ({
      page,
    }) => {
      desktopOnly();
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto("/?zeit=12:00");
      const ids = await windowIds(page);
      expect(ids).toEqual(
        expect.arrayContaining(["welcome", "monitor", "finder", "about"]),
      );
      for (const id of ids) await foldInPlace(page, id);
    });
  }
}

test("a window folded at the end of the page stays under the pointer", async ({
  page,
}) => {
  desktopOnly();
  await page.goto("/?zeit=12:00");
  // Scrolled to the very bottom, a shorter page would pull the window down.
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const ids = await windowIds(page);
  const last = ids.at(-1)!;
  await foldInPlace(page, last);
});

test("a click while the window still folds turns it back in place", async ({
  page,
}) => {
  desktopOnly();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?zeit=12:00");
  const win = page.locator('[data-win="welcome"]');
  const bar = win.locator(":scope > .win-bar");
  const button = bar.locator(".shade");
  await button.hover();
  await settled(win);
  const bar0 = await boxOf(bar);
  const win0 = await boxOf(win);
  const { x, y, width, height } = await boxOf(button);
  for (let i = 0; i < 3; i++)
    await page.mouse.click(x + width / 2, y + height / 2);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await settled(win);
  expectSameBox(await boxOf(bar), bar0, "title bar");
  expectSameBox(await boxOf(win), win0, "unfolded window");
});
