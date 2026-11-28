import { expect, test, type Page } from "@playwright/test";

// The name follows the finger (docs/MOBIL-FEINPLANUNG.md, task 15). The finger is held
// down through CDP, since `tap()` lifts it again at once; so Chromium only.

test.beforeEach(({ browserName }) => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
  test.skip(browserName !== "chromium", "touch held down via CDP");
});

async function holdFinger(page: Page, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  return async () => {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
}

/** Lets a requestAnimationFrame callback of the page run. */
function nextFrame(page: Page) {
  return page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => r(null))),
  );
}

const first = ".space-start .name-vis .ch >> nth=0";
const last = ".space-start .name-vis .ch >> nth=-1";

function axis(page: Page, selector: string, name: "--wd" | "--wg") {
  return page
    .locator(selector)
    .evaluate((el, n) => (el as HTMLElement).style.getPropertyValue(n), name);
}

test.describe("name", { tag: "@mobile" }, () => {
  test("narrows and bolds the letters under the finger, then rests", async ({
    page,
  }) => {
    await page.goto("/");
    const b = await page.locator(first).boundingBox();
    if (!b) throw new Error("first letter is not rendered");
    let lift = async () => {};
    // The listeners attach on hydration; until then a touch finds nobody.
    await expect(async () => {
      await lift();
      lift = await holdFinger(page, b.x + b.width / 2, b.y + b.height / 2);
      await nextFrame(page);
      expect(Number(await axis(page, first, "--wg"))).toBeGreaterThan(780);
    }).toPass({ intervals: [100, 250, 500] });
    expect(Number(await axis(page, first, "--wd"))).toBeLessThan(75);
    // The last letter sits on the second line, far from the finger.
    expect(Number(await axis(page, last, "--wg"))).toBeLessThan(760);

    await lift();
    await expect.poll(() => axis(page, first, "--wd")).toBe("");
    expect(await axis(page, first, "--wg")).toBe("");
  });

  test("stays still with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    // Hydrated, so the listeners would be there.
    await page.waitForLoadState("networkidle");
    const b = await page.locator(first).boundingBox();
    if (!b) throw new Error("first letter is not rendered");
    const lift = await holdFinger(page, b.x + b.width / 2, b.y + b.height / 2);
    await nextFrame(page);
    await nextFrame(page);
    expect(await axis(page, first, "--wd")).toBe("");
    await lift();
  });
});
