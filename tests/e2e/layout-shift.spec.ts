import { expect, test, type Page } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { showTrainingPlaceholders } from "../support/menu-load";
import {
  startOwnServer,
  startSplitProxy,
  writeTrainingCache,
  type CachedActivity,
} from "../support/own-server";

// Nothing on the start page moves while it loads (docs/QUALITAET.md: CLS at most 0.01,
// B2): not when the document arrives in parts, as it does for the first visitor after
// a server start (HOME-124, HOME-145), and not when the training numbers stream in,
// whatever state the Strava cache is in (HOME-97).

const CLS_BUDGET = 0.01;

/** Records every layout shift from the first paint on, with what moved (Chromium). */
async function recordShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: { value: number; sources: string[] }[] = [];
    (window as unknown as { __shifts: typeof shifts }).__shifts = shifts;
    if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift"))
      return;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources: { node: Node | null }[];
      })[]) {
        if (entry.hadRecentInput) continue;
        shifts.push({
          value: entry.value,
          sources: entry.sources.map(({ node }) => {
            const el = node instanceof Element ? node : node?.parentElement;
            return el
              ? `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`
              : "?";
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

async function shifts(page: Page) {
  // Fonts and the frame after them: a late swap would shift here.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  return page.evaluate(
    () =>
      (
        window as unknown as {
          __shifts: { value: number; sources: string[] }[];
        }
      ).__shifts,
  );
}

const total = (list: { value: number }[]) =>
  list.reduce((sum, s) => sum + s.value, 0);

interface WallpaperLog {
  /** Frames rendered before the page had its work section: a partial page. */
  partialFrames: number;
  /** Every blob of the page-long wallpaper layer, by class, where it was last. */
  blobs: Record<string, string>;
  /** Each time a blob stood elsewhere in the page than in the frame before. */
  moves: string[];
}

/**
 * Follows the wallpaper's blobs frame by frame, in page coordinates. Layout shift
 * entries exist in Chromium only; this works in every browser (HOME-151).
 */
async function recordWallpaper(page: Page) {
  await page.addInitScript(() => {
    const log: WallpaperLog = { partialFrames: 0, blobs: {}, moves: [] };
    (window as unknown as { __wall: WallpaperLog }).__wall = log;
    const frame = () => {
      if (document.querySelector(".desk") && !document.getElementById("arbeit"))
        log.partialFrames++;
      for (const blob of document.querySelectorAll(".wall .blob")) {
        const r = blob.getBoundingClientRect();
        const at = `${Math.round(r.left + scrollX)},${Math.round(r.top + scrollY)}`;
        const was = log.blobs[blob.className];
        if (was !== undefined && was !== at)
          log.moves.push(`${blob.className}: ${was} -> ${at}`);
        log.blobs[blob.className] = at;
      }
      if (document.readyState !== "complete") requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

async function wallpaper(page: Page) {
  await page.waitForFunction(() => document.readyState === "complete");
  return page.evaluate(
    () => (window as unknown as { __wall: WallpaperLog }).__wall,
  );
}

test.describe("first load after a server start", { tag: "@browsers" }, () => {
  test("does not shift when the page arrives in parts", async ({
    page,
    browserName,
  }) => {
    // A server that has not answered a request yet, behind a connection that stalls
    // right before the work section: the browser paints the first part on its own.
    const server = await startOwnServer();
    const proxy = await startSplitProxy(server.url, {
      splitAt: 'id="arbeit"',
      pause: 1_500,
    });
    try {
      await recordShifts(page);
      await recordWallpaper(page);
      await page.goto(`${proxy.url}/`);
      await expect(page.locator("#arbeit")).toBeAttached();
      // The wallpaper's blobs sit at percentages of the page height. On the short
      // first part they stood elsewhere and jumped once the rest came (HOME-124,
      // HOME-145, HOME-151); now they appear with the page's final height.
      const wall = await wallpaper(page);
      expect(wall.partialFrames, "a partial page was painted").toBeGreaterThan(
        0,
      );
      expect(Object.keys(wall.blobs)).toHaveLength(8);
      expect(wall.moves).toEqual([]);
      if (browserName === "chromium") {
        const found = await shifts(page);
        expect(
          total(found),
          JSON.stringify(found, null, 1),
        ).toBeLessThanOrEqual(CLS_BUDGET);
      }
    } finally {
      await proxy.stop();
      await server.stop();
    }
  });
});

test.describe("training holes", () => {
  const isDesktop = () => test.info().project.metadata.shell === "desktop";

  /** Where everything around the holes sits, and the holes' own boxes. */
  async function boxes(page: Page) {
    return page.evaluate((desktop) => {
      const rect = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) return `${selector}: missing`;
        const r = el.getBoundingClientRect();
        return `${selector}: ${r.x.toFixed(1)},${r.y.toFixed(1)} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`;
      };
      const selectors = desktop
        ? [
            ".menubar .mb-load",
            ".menubar .mb-clock",
            "#monitor",
            ".mon-readout",
          ]
        : [".mon-mini", ".mon-mini summary"];
      return [
        ...selectors.map(rect),
        `page height: ${document.documentElement.scrollHeight}`,
      ];
    }, isDesktop());
  }

  async function settle(page: Page, url: string) {
    await page.goto(url);
    await expect(page.locator(".mon-wait")).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
  }

  const hour = 1;
  const day = 24;
  const states: [string, CachedActivity[], Date | null, string][] = [
    // The longest last session there is, and every sport at 100 %.
    [
      "full",
      [
        { sport: "Swim", hoursAgo: day + 4, minutes: 65, metres: 1500 },
        { sport: "Run", hoursAgo: 2 * day, minutes: 400, metres: 60_000 },
        { sport: "WeightTraining", hoursAgo: 3 * day, minutes: 400, metres: 0 },
        {
          sport: "Workout",
          name: "Hockey",
          hoursAgo: 4 * day,
          minutes: 400,
          metres: 0,
        },
        { sport: "Swim", hoursAgo: 5 * day, minutes: 400, metres: 8000 },
      ],
      new Date(),
      "100",
    ],
    // A cache nobody synced for months: everything at 0, the last session long ago.
    [
      "stale",
      [{ sport: "Run", hoursAgo: 90 * day, minutes: 30, metres: 5000 }],
      new Date(Date.now() - 90 * day * 3_600_000),
      "0",
    ],
    // Synced, but nothing in it: no last session at all.
    ["empty", [], new Date(), "0"],
    // Just one short session today.
    [
      "light",
      [{ sport: "Run", hoursAgo: hour, minutes: 20, metres: 4000 }],
      new Date(),
      "6",
    ],
  ];

  test("keep their boxes in every state of the data", async ({
    page,
    baseURL,
  }) => {
    // The demo data of the shared server, then the placeholder that stands while the
    // numbers stream in (and for good when the source fails).
    await settle(page, "/");
    const reference = await boxes(page);
    await showTrainingPlaceholders(page, `${baseURL}/`);
    expect(await boxes(page), "placeholder").toEqual(reference);

    const dataDir = mkdtempSync(join(tmpdir(), "layout-shift-"));
    const server = await startOwnServer({
      STRAVA_CLIENT_ID: "4711",
      STRAVA_CLIENT_SECRET: "dummy",
      DATA_DIR: dataDir,
    });
    try {
      for (const [name, activities, syncedAt, load] of states) {
        writeTrainingCache(dataDir, activities, syncedAt);
        await settle(page, `${server.url}/`);
        // The cache's numbers, not the demo data.
        await expect(
          page.locator(isDesktop() ? ".mon-v b" : ".mon-mini-v"),
        ).toHaveText(isDesktop() ? load : `${load} %`);
        expect(await boxes(page), name).toEqual(reference);
      }
    } finally {
      await server.stop();
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});
