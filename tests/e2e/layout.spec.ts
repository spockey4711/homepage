import { expect, test, type Page } from "@playwright/test";

// Which shell a viewport gets (src/shells/config.ts, docs/adr/0005). Runs in every
// Playwright project; each project names the shell it expects in its metadata.

type ShellId = "desktop" | "mobile";

function expectedShell(): ShellId {
  return test.info().project.metadata.shell as ShellId;
}

async function visibleShells(page: Page): Promise<ShellId[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-shell]"))
      .filter((el) => getComputedStyle(el).display !== "none")
      .map((el) => el.dataset.shell as "desktop" | "mobile"),
  );
}

test.describe("shell breakpoint", { tag: "@layout" }, () => {
  test("shows exactly the expected shell without horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/");
    expect(await visibleShells(page)).toEqual([expectedShell()]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("switches exactly at 1024 x 600", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "one project is enough");
    await page.goto("/");
    const cases: [number, number, ShellId][] = [
      [1023, 800, "mobile"],
      [1024, 700, "desktop"],
      [1024, 600, "desktop"],
      [1440, 599, "mobile"],
      [1366, 630, "desktop"],
    ];
    for (const [width, height, shell] of cases) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() => visibleShells(page), { message: `${width} x ${height}` })
        .toEqual([shell]);
    }
  });
});

test.describe("start screen icon column", { tag: "@layout" }, () => {
  // The desktop icons own a column on the right of the start screen. No window may
  // reach into it, and welcome and monitor either keep a gap or overlap on purpose:
  // a sliver of a few pixels reads as a layout slip.
  test("no start window reaches into the desktop icons", async ({ page }) => {
    test.skip(
      test.info().project.metadata.shell !== "desktop",
      "desktop shell only",
    );
    const sizes =
      test.info().project.name === "desktop"
        ? [
            { width: 1440, height: 900 },
            { width: 1024, height: 600 },
            { width: 1024, height: 768 },
            { width: 1279, height: 800 },
            { width: 1280, height: 720 },
            { width: 1920, height: 1080 },
          ]
        : [page.viewportSize()!];
    await page.goto("/");
    for (const size of sizes) {
      await page.setViewportSize(size);
      const label = `${size.width} x ${size.height}`;
      const icons = page.locator("#start .icons");
      await expect(icons, label).toBeVisible();
      const iconsLeft = (await icons.boundingBox())!.x;
      const windows = page.locator("#start .win");
      expect(await windows.count(), label).toBeGreaterThan(1);
      for (const win of await windows.all()) {
        const id = await win.getAttribute("data-win");
        const box = (await win.boundingBox())!;
        expect(
          iconsLeft - (box.x + box.width),
          `${label}: gap between ${id} and the icon column`,
        ).toBeGreaterThanOrEqual(8);
      }
      const welcome = (await page
        .locator('#start [data-win="welcome"]')
        .boundingBox())!;
      const monitor = (await page
        .locator('#start [data-win="monitor"]')
        .boundingBox())!;
      const overlap = welcome.x + welcome.width - monitor.x;
      expect(
        overlap <= -8 || overlap >= 24,
        `${label}: welcome and monitor overlap by ${overlap.toFixed(1)} px, want a gap of 8 px or an overlap of 24 px`,
      ).toBe(true);
    }
  });
});
