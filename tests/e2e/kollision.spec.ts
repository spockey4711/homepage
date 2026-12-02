import { expect, test } from "@playwright/test";

import { settled } from "../support/axe";

// No accidental collisions in the desktop arrangement (docs/QUALITAET.md, D3): any two
// windows or desktop icons either overlap clearly and on purpose (listed below) or keep
// at least 8 px apart; no edge touches another. Nothing sticks out over the side of the
// viewport, and the first screen stands clear of the menu bar and the dock. On every
// desktop viewport (@layout).

/** The gap two neighbours keep at least. */
const GAP = 8;
/** An overlap on purpose is at least this deep on both axes, so it reads as one. */
const CLEAR_OVERLAP = 16;

/** Overlaps on purpose: one window lies over another (src/shells/desktop/shell.css). */
const INTENDED = [
  // Below 1280 px the monitor overlaps the welcome window by 40 px.
  ["welcome", "monitor"],
  // The contact card lies over the "Über mich" text.
  ["about", "contact"],
] as const;

/** Edges that touch today, with the item that tracks them. */
const KNOWN: Record<string, string> = {
  "fuelivo / hockey-videoanalyse": "HOME-169",
  "hockey-videoanalyse / iw-patentdaten": "HOME-169",
};

interface Item {
  name: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const pairName = (a: Item, b: Item) => `${a.name} / ${b.name}`;
const isIntended = (a: Item, b: Item) =>
  INTENDED.some(
    ([x, y]) =>
      (a.name === x && b.name === y) || (a.name === y && b.name === x),
  );

/** Gap between two boxes: positive apart, negative overlap (per axis). */
function gaps(a: Item, b: Item) {
  return {
    x: Math.max(a.left - b.right, b.left - a.right),
    y: Math.max(a.top - b.bottom, b.top - a.bottom),
  };
}

test.describe("desktop arrangement", { tag: "@layout" }, () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      test.info().project.metadata.shell !== "desktop",
      "the desktop arrangement only",
    );
    await page.goto("/?zeit=12:00");
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    await settled(page);
  });

  /** Every window and desktop icon, in page coordinates (scroll at the top). */
  const measure = (page: import("@playwright/test").Page) =>
    page.evaluate(() => {
      const shell = document.querySelector('[data-shell="desktop"]')!;
      const box = (el: Element, name: string) => {
        const r = el.getBoundingClientRect();
        return {
          name,
          left: r.left,
          top: r.top + scrollY,
          right: r.right,
          bottom: r.bottom + scrollY,
        };
      };
      const shown = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      return {
        items: [
          ...[...document.querySelectorAll<HTMLElement>("[data-win]")]
            .filter(shown)
            .map((el) => box(el, el.dataset.win!)),
          ...[...document.querySelectorAll(".icons .icon")]
            .filter(shown)
            .map((el) => box(el, `icon ${el.textContent!.trim()}`)),
        ],
        bar: box(shell.querySelector(".menubar")!, "menu bar"),
        dock: box(shell.querySelector(".dock")!, "dock"),
        width: innerWidth,
        height: innerHeight,
      };
    });

  test("windows and icons overlap on purpose or keep 8 px apart", async ({
    page,
  }) => {
    const { items } = await measure(page);
    expect(items.length).toBeGreaterThan(10);
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i]!;
        const b = items[j]!;
        // The icon column is one list with its own rhythm (layout.spec.ts).
        if (a.name.startsWith("icon ") && b.name.startsWith("icon ")) continue;
        const { x, y } = gaps(a, b);
        if (Math.max(x, y) >= GAP) continue;
        const name = pairName(a, b);
        const overlap = Math.min(-x, -y);
        const what = `${name}: ${Math.max(x, y) >= 0 ? `${Math.round(Math.max(x, y))} px apart` : `overlap ${Math.round(-x)} x ${Math.round(-y)} px`}`;
        if (name in KNOWN) {
          test.info().annotations.push({
            type: "collision",
            description: `${what} (${KNOWN[name]})`,
          });
          continue;
        }
        if (isIntended(a, b)) {
          expect
            .soft(overlap, `${what}: an overlap on purpose is clear`)
            .toBeGreaterThanOrEqual(CLEAR_OVERLAP);
        } else {
          expect.soft(what, "neither 8 px apart nor on purpose").toBe("");
        }
      }
    }
  });

  test("nothing sticks out over the side of the viewport", async ({ page }) => {
    const { items, width } = await measure(page);
    for (const item of items) {
      expect
        .soft(item.left, `${item.name}: left edge`)
        .toBeGreaterThanOrEqual(0);
      expect
        .soft(item.right, `${item.name}: right edge`)
        .toBeLessThanOrEqual(width);
    }
  });

  test("the first screen stands clear of the menu bar and the dock", async ({
    page,
  }) => {
    const { items, bar, dock, height } = await measure(page);
    const firstScreen = items.filter((item) => item.top < height);
    expect(firstScreen.length).toBeGreaterThan(0);
    for (const item of firstScreen) {
      expect
        .soft(item.top - bar.bottom, `${item.name}: below the menu bar`)
        .toBeGreaterThanOrEqual(GAP);
      // The icon column ends level with the dock, beside it (layout.spec.ts).
      if (item.right <= dock.left || item.left >= dock.right) continue;
      expect
        .soft(dock.top - item.bottom, `${item.name}: above the dock`)
        .toBeGreaterThanOrEqual(GAP);
    }
  });

  for (const [pair, item] of Object.entries(KNOWN)) {
    test(`${pair} keep 8 px apart (${item})`, async ({ page }) => {
      test.fixme(true, `${item}: the rows of Arbeit touch`);
      const { items } = await measure(page);
      const [a, b] = pair
        .split(" / ")
        .map((n) => items.find((i) => i.name === n)!);
      const { x, y } = gaps(a!, b!);
      expect(Math.max(x, y)).toBeGreaterThanOrEqual(GAP);
    });
  }
});
