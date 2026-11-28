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
