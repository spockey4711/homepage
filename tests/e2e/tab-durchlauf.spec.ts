import { expect, test, type Page } from "@playwright/test";

// A full Tab walk through the start page (QUALITAET.md, U5): every interactive element
// is reached, in reading order, with a visible focus ring, in view and not hidden under
// the menu bar, dock or pill, and Tab leaves the page at the end (no focus trap).
// Runs on the reference viewports of both shells: desktop (1440 x 900), mobile (390 x 844).

test.skip(
  () => !["desktop", "mobile"].includes(test.info().project.name),
  "one project per shell",
);

// Smooth scrolling would only delay each stop; where it ends is the same.
test.use({ reducedMotion: "reduce" });

const MAX_STOPS = 200;

/** Reading order of the page: chrome before the content, then space by space. */
const REGIONS = ["chrome", "start", "arbeit", "dateien", "ueber", "footer"];

interface Stop {
  index: number;
  name: string;
  region: string;
  /** Problems with this stop, empty if fine. */
  problems: string[];
}

async function hydrated(page: Page) {
  const shell = String(test.info().project.metadata.shell);
  const first = page.locator(
    shell === "desktop" ? '[data-shell="desktop"] .mb-logo' : ".pill-nav .pill",
  );
  await expect
    .poll(() =>
      first.evaluate((el) =>
        Object.keys(el).some((k) => k.startsWith("__reactProps")),
      ),
    )
    .toBe(true);
}

/** Visible elements Tab should stop at, numbered (as expandos) for the walk. */
async function tabbables(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const sel =
      'a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable="true"]';
    const list = [...document.querySelectorAll<HTMLElement>(sel)].filter(
      (el) =>
        el.tabIndex >= 0 &&
        !el.matches(":disabled") &&
        !el.closest("[inert]") &&
        el.checkVisibility({ visibilityProperty: true }) &&
        el.getClientRects().length > 0,
    );
    const w = window as unknown as { __tabbables: HTMLElement[] };
    w.__tabbables = list;
    return list.map(
      (el) =>
        `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`,
    );
  });
}

/** Checks the focused element once it has scrolled into view. */
async function inspectFocus(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const w = window as unknown as { __tabbables: HTMLElement[] };
    const name = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
    const problems: string[] = [];

    const cs = getComputedStyle(el);
    const hasRing = (style: CSSStyleDeclaration) =>
      style.outlineStyle !== "none" &&
      parseFloat(style.outlineWidth) >= 2 &&
      !/(?:rgba\(.*,\s*0\)|transparent)/.test(style.outlineColor);
    // The ring sits on the element, or on the card it stands for (a link that covers
    // a whole card rings the card, `:has(:focus-visible)`).
    let ring = hasRing(cs);
    for (let n = el.parentElement; !ring && n; n = n.parentElement) {
      ring = n.matches(":has(:focus-visible)") && hasRing(getComputedStyle(n));
    }
    if (!el.matches(":focus-visible") || !ring) problems.push("no focus ring");

    let opaque = true;
    for (let n: HTMLElement | null = el; n; n = n.parentElement) {
      if (parseFloat(getComputedStyle(n).opacity) < 0.1) opaque = false;
    }
    if (!opaque || cs.visibility !== "visible") problems.push("invisible");

    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) problems.push("no size");
    const fits = r.height <= innerHeight && r.width <= innerWidth;
    if (
      fits &&
      (r.top < -0.5 ||
        r.left < -0.5 ||
        r.bottom > innerHeight + 0.5 ||
        r.right > innerWidth + 0.5)
    )
      problems.push(
        `off screen (${Math.round(r.left)}, ${Math.round(r.top)}, ${Math.round(r.width)} x ${Math.round(r.height)})`,
      );

    // Covered by something else (menu bar, dock, pill) at its centre or an edge. Edge
    // midpoints, not corners: a rounded corner shows what lies behind it.
    const inset = 3;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const points: [number, number][] = [
      [cx, cy],
      [cx, r.top + inset],
      [cx, r.bottom - inset],
      [r.left + inset, cy],
      [r.right - inset, cy],
    ];
    for (const [x, y] of points) {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit && !el.contains(hit) && !hit.contains(el)) {
        problems.push(
          `covered by .${String(hit.className).split(" ")[0]} at ${Math.round(x)}, ${Math.round(y)}`,
        );
        break;
      }
    }

    const section = el.closest("main section[id]")?.id;
    const region = section
      ? section
      : el.closest("footer")
        ? "footer"
        : el.closest("main")
          ? "main"
          : "chrome";
    return { index: w.__tabbables.indexOf(el), name, region, problems };
  });
}

/** Waits until the focused element has stopped moving (scroll into view). */
async function settled(page: Page) {
  let last = "";
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => {
        const r = document.activeElement?.getBoundingClientRect();
        return r ? `${Math.round(r.top)},${Math.round(r.left)},${scrollY}` : "";
      });
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}

test("Tab reaches every element in order, visibly and without a trap", async ({
  page,
}) => {
  await page.goto("/?zeit=12:00");
  await hydrated(page);
  const expected = await tabbables(page);
  expect(expected.length).toBeGreaterThan(20);

  const stops: Stop[] = [];
  let left = false;
  for (let i = 0; i < MAX_STOPS; i++) {
    await page.keyboard.press("Tab");
    await settled(page);
    const stop = await inspectFocus(page);
    if (!stop) {
      left = true;
      break;
    }
    stops.push(stop);
  }

  // No trap: Tab walks off the end of the page.
  expect(left, `focus trapped after ${stops.length} stops`).toBe(true);

  // The skip link comes first.
  expect(stops[0]?.name).toContain("Zum Inhalt springen");

  // Every stop is visible and in view.
  const bad = stops
    .filter((s) => s.problems.length > 0)
    .map((s) => `${s.name}: ${s.problems.join(", ")}`);
  expect(bad).toEqual([]);

  // Every interactive element is reached, each once, and nothing else is.
  const unknown = stops.filter((s) => s.index === -1).map((s) => s.name);
  expect(unknown, "stops that are not visible tabbables").toEqual([]);
  const reached = new Set(stops.map((s) => s.index));
  const missed = expected.filter((_, i) => !reached.has(i));
  expect(missed, "never reached by Tab").toEqual([]);
  expect(stops).toHaveLength(expected.length);

  // Reading order: chrome, then the spaces from top to bottom, then the footer.
  const regions = stops.map((s) => REGIONS.indexOf(s.region));
  expect(regions, "every stop in a known region").not.toContain(-1);
  const backwards = stops.filter(
    (s, i) => i > 0 && regions[i]! < regions[i - 1]!,
  );
  expect(
    backwards.map((s) => `${s.name} (${s.region})`),
    "stops that jump back to an earlier region",
  ).toEqual([]);

  // Shift+Tab walks the same way back, starting from outside the page.
  const back: number[] = [];
  for (let i = 0; i < stops.length; i++) {
    await page.keyboard.press("Shift+Tab");
    const index = await page.evaluate(() => {
      const w = window as unknown as { __tabbables: HTMLElement[] };
      return w.__tabbables.indexOf(document.activeElement as HTMLElement);
    });
    back.push(index);
  }
  expect(back).toEqual(stops.map((s) => s.index).reverse());
});
