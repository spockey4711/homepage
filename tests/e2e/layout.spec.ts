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

type Box = { left: number; top: number; right: number; bottom: number };

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

// The start space as the first screen shows it: the icon column on the right fits
// between the menu bar and the bottom edge, and the dock covers no text. On a small
// laptop (1280 x 720) the trash once hung below the edge, only its badge in view.
test.describe("start screen", { tag: "@layout" }, () => {
  test.beforeEach(async ({ page }) => {
    test.skip(expectedShell() !== "desktop", "desktop shell only");
    await page.goto("/?zeit=12:00");
    await expect(page.locator(".icons .icon").first()).toBeVisible();
  });

  test("every desktop icon is whole on the screen", async ({ page }) => {
    const { icons, bar, dock, height } = await page.evaluate(() => {
      const box = (el: Element) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        return { left, top, right, bottom };
      };
      const shell = document.querySelector('[data-shell="desktop"]')!;
      return {
        // The badge sticks out of the clay icon, so it counts as well.
        icons: Array.from(
          document.querySelectorAll(".icons .icon"),
          (icon) => ({
            name: icon.textContent!.trim(),
            parts: Array.from(
              icon.querySelectorAll(".ico, .badge, .icon-l"),
              box,
            ),
          }),
        ),
        bar: box(shell.querySelector(".menubar")!),
        dock: box(shell.querySelector(".dock")!),
        height: window.innerHeight,
      };
    });
    expect(icons.length).toBeGreaterThan(0);
    for (const { name, parts } of icons) {
      for (const part of parts) {
        expect(part.top, `${name} below the menu bar`).toBeGreaterThanOrEqual(
          bar.bottom,
        );
        expect(
          part.bottom,
          `${name} above the bottom edge`,
        ).toBeLessThanOrEqual(height);
        expect(overlaps(part, dock), `${name} clear of the dock`).toBe(false);
      }
    }
  });

  test("the dock covers no text", async ({ page }) => {
    const covered = await page.evaluate(() => {
      const dock = document
        .querySelector('[data-shell="desktop"] .dock')!
        .getBoundingClientRect();
      const hits: string[] = [];
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent!.trim();
        const parent = node.parentElement;
        if (!text || !parent || parent.closest(".dock")) continue;
        const style = getComputedStyle(parent);
        if (style.visibility !== "visible" || Number(style.opacity) === 0) {
          continue;
        }
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of Array.from(range.getClientRects())) {
          if (r.width === 0 || r.height === 0) continue;
          if (
            r.left < dock.right &&
            dock.left < r.right &&
            r.top < dock.bottom &&
            dock.top < r.bottom
          ) {
            hits.push(text.slice(0, 40));
            break;
          }
        }
      }
      return hits;
    });
    expect(covered).toEqual([]);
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
    // The narrow desktops have no project of their own; laptop-small and monitor-fhd
    // cover 1280 x 720 and 1920 x 1080.
    const sizes =
      test.info().project.name === "desktop"
        ? [
            { width: 1440, height: 900 },
            { width: 1024, height: 600 },
            { width: 1024, height: 768 },
            { width: 1279, height: 800 },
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
