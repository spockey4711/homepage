import { expect, test, type Page } from "@playwright/test";

import { PAGES } from "../support/pages";

// Zoom and reflow (docs/QUALITAET.md, X7; WCAG 1.4.4, 1.4.10, 2.4.11). A desktop browser
// zoomed in keeps its window and shrinks the CSS viewport: 1280 x 720 at 200 % is a
// 640 x 360 viewport with two device pixels per CSS pixel, 1280 x 1024 at 400 % is the
// 320 x 256 of WCAG's reflow criterion. Both get the mobile shell (ADR 0005), without
// touch. On every public page and the 404 page: nothing runs out of the viewport or
// out of its box, and the keyboard reaches every control without the pill covering it.

const sizes = [
  {
    name: "200 % zoom",
    viewport: { width: 640, height: 360 },
    deviceScaleFactor: 2,
  },
  {
    name: "320 px reflow",
    viewport: { width: 320, height: 256 },
    deviceScaleFactor: 4,
  },
];

const pages = ["/", ...PAGES];

/** Text that stays cut on purpose until Yannik decides, each with its Plane item. */
const KNOWN_CUT = [
  // HOME-140: the time machine's address bar trails off at 320 px.
  ".zm-url",
  // HOME-148: the training card in "Über mich" is one line by design and trails off.
  ".mon-mini-k",
  // HOME-154: the Finder card's title fits on macOS, Linux hints its font wider.
  "#dateien .win-title",
];

test.beforeEach(() => {
  test.skip(
    test.info().project.name !== "desktop",
    "sets its own viewports: one project is enough",
  );
});

test("covers every page of the sitemap", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const listed = Array.from(
    xml.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => new URL(m[1]!).pathname,
  );
  expect(listed.length).toBeGreaterThan(5);
  for (const path of listed) expect(pages).toContain(path);
});

async function open(page: Page, path: string) {
  // The 3D scene of a demo needs its two dimensions (an exception of WCAG 1.4.10), and
  // rendering it in software WebGL takes the CPU the parallel tests need (demos.spec.ts).
  // What is tested is the page around it, with its still image.
  await page.route("**/demos/*/assets/mount-*.js", (r) => r.abort());
  await page.goto(`${path}?zeit=12:00`);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Boxes that stick out of the viewport sideways, and text that runs out of its box,
 * including text an ellipsis cuts off. Content of a scroll container (a code block, a
 * wide table) may be wider: it scrolls on its own, the page does not.
 */
function overflowing(page: Page, knownCut: string[]) {
  return page.evaluate((knownCut) => {
    const vw = document.documentElement.clientWidth;
    const label = (el: Element) =>
      `${el.tagName.toLowerCase()}${Array.from(el.classList, (c) => `.${c}`).join("")}`;
    const shown = (el: Element) => {
      if (el.getClientRects().length === 0) return false;
      const style = getComputedStyle(el);
      return style.visibility === "visible" && Number(style.opacity) > 0;
    };
    /** The nearest ancestor that clips or scrolls sideways, below body. */
    const clipper = (el: Element) => {
      for (
        let a = el.parentElement;
        a && a !== document.body;
        a = a.parentElement
      ) {
        if (getComputedStyle(a).overflowX !== "visible") return a;
      }
      return null;
    };
    const scrolls = (el: Element | null) =>
      !!el && /auto|scroll/.test(getComputedStyle(el).overflowX);

    const boxes: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (!shown(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left >= -1 && r.right <= vw + 1) continue;
      const clip = clipper(el);
      if (clip) {
        const c = clip.getBoundingClientRect();
        // Cut inside a box that itself fits: the text check below sees what is lost.
        if (scrolls(clip) || (c.left >= -1 && c.right <= vw + 1)) continue;
      }
      boxes.push(
        `${label(el)} spans ${Math.round(r.left)} to ${Math.round(r.right)}`,
      );
    }

    const texts: string[] = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.trim();
      const parent = node.parentElement;
      if (!text || !parent || !shown(parent)) continue;
      if (parent.closest("svg, script, style, noscript")) continue;
      if (knownCut.some((s) => parent.closest(s))) continue;
      let box: Element = parent;
      while (
        box.parentElement &&
        getComputedStyle(box).display.startsWith("inline")
      ) {
        box = box.parentElement;
      }
      let scroller = false;
      for (
        let a: Element | null = parent;
        a && a !== document.body;
        a = a.parentElement
      ) {
        if (scrolls(a)) scroller = true;
      }
      if (scroller) continue;
      const b = box.getBoundingClientRect();
      // Visually hidden text sits in a 1 px box.
      if (b.width <= 1 || b.height <= 1) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // A box that clips (an ellipsis) loses whatever sticks out, and so does the
      // viewport. A box that does not clip may let a glyph overhang a little: the
      // clock's digits overshoot their fixed box by one to three pixels, depending on
      // the platform's font hinting. Half an em still catches a word that runs out of
      // its column.
      const clips = getComputedStyle(box).overflowX !== "visible";
      const slack = clips
        ? 1
        : parseFloat(getComputedStyle(parent).fontSize) / 2;
      const out = Array.from(range.getClientRects()).some(
        (r) =>
          r.width > 0 &&
          (r.left < -1 ||
            r.right > vw + 1 ||
            r.left < b.left - slack ||
            r.right > b.right + slack),
      );
      if (out) texts.push(`${label(box)} "${text.slice(0, 40)}"`);
    }
    return {
      scroll: document.documentElement.scrollWidth - window.innerWidth,
      boxes,
      texts,
    };
  }, knownCut);
}

/**
 * Tabs through the page once around and returns every focused element that the
 * viewport or a fixed layer (the pill) hides completely (WCAG 2.4.11).
 */
async function hiddenFocus(page: Page) {
  const hidden: string[] = [];
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press("Tab");
    const step = await page.evaluate(
      () =>
        new Promise<{ name: string; seen: boolean; again: boolean } | null>(
          (resolve) => {
            const measure = () => {
              const el = document.activeElement;
              if (!el || el === document.body) return resolve(null);
              const w = window as Window & { tabStart?: Element };
              const again = w.tabStart === el;
              w.tabStart ??= el;
              const r = el.getBoundingClientRect();
              const xs = [0.1, 0.5, 0.9].map((f) => r.left + f * r.width);
              const ys = [0.1, 0.5, 0.9].map((f) => r.top + f * r.height);
              const seen = xs.some((x) =>
                ys.some((y) => {
                  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) {
                    return false;
                  }
                  const hit = document.elementFromPoint(x, y);
                  return !!hit && (hit === el || el.contains(hit));
                }),
              );
              const name =
                el.getAttribute("aria-label") ??
                (el.textContent ?? "").trim().slice(0, 40);
              resolve({
                name: `${el.tagName.toLowerCase()} "${name}"`,
                seen,
                again,
              });
            };
            // Wait until the element stands still: the skip link slides in (a short
            // transition even with reduced motion), and focus may scroll the page.
            let last = "";
            let frames = 0;
            const settle = () => {
              const now = JSON.stringify(
                document.activeElement?.getBoundingClientRect(),
              );
              if ((now !== last || frames < 2) && frames < 60) {
                last = now;
                frames++;
                requestAnimationFrame(settle);
              } else measure();
            };
            requestAnimationFrame(settle);
          },
        ),
    );
    if (!step) continue;
    if (step.again) break;
    if (!step.seen && !hidden.includes(step.name)) hidden.push(step.name);
  }
  return hidden;
}

for (const size of sizes) {
  test.describe(size.name, () => {
    test.use({
      viewport: size.viewport,
      deviceScaleFactor: size.deviceScaleFactor,
      reducedMotion: "reduce",
    });

    for (const path of pages) {
      test(`${path} fits the width`, async ({ page }) => {
        await open(page, path);
        const result = await overflowing(page, KNOWN_CUT);
        expect(result.scroll, "horizontal scroll").toBeLessThanOrEqual(0);
        expect(result.boxes, "boxes out of the viewport").toEqual([]);
        expect(result.texts, "text out of its box").toEqual([]);
      });

      test(`${path}: the keyboard reaches every control in view`, async ({
        page,
      }) => {
        await open(page, path);
        expect(await hiddenFocus(page)).toEqual([]);
      });
    }

    test("Wohin? reaches every entry", async ({ page }) => {
      await open(page, "/");
      await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).click();
      const panel = page.getByRole("dialog", { name: "Wohin?" });
      await expect(panel).toBeVisible();
      const entries = panel.locator("a, button, input");
      const count = await entries.count();
      expect(count).toBeGreaterThan(10);
      for (let i = 0; i < count; i++) {
        const entry = entries.nth(i);
        await entry.scrollIntoViewIfNeeded();
        const free = await entry.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2,
          );
          return !!hit && (hit === el || el.contains(hit));
        });
        expect(free, await entry.innerText()).toBe(true);
      }
    });
  });
}

test.describe("320 px reflow", () => {
  test.use({ viewport: { width: 320, height: 256 }, deviceScaleFactor: 4 });

  // HOME-140: the address bar cuts every version's address; Yannik decides the fix.
  test.fixme("the time machine shows the whole address", async ({ page }) => {
    await open(page, "/zeitmaschine");
    const result = await overflowing(page, []);
    expect(result.texts).toEqual([]);
  });
});

test.describe("320 px reflow, Finder", () => {
  test.use({ viewport: { width: 320, height: 256 }, deviceScaleFactor: 4 });

  // HOME-154: the title trails off on Linux (CI); Yannik decides the fix.
  test.fixme("the Finder card shows its whole title", async ({ page }) => {
    await open(page, "/");
    const result = await overflowing(page, [".zm-url", ".mon-mini-k"]);
    expect(result.texts).toEqual([]);
  });
});

test.describe("200 % zoom", () => {
  test.use({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });

  // HOME-148: one line by design, so name and note trail off; Yannik decides the fix.
  test.fixme("the training card shows its whole name and note", async ({
    page,
  }) => {
    await open(page, "/");
    const result = await overflowing(page, [".zm-url"]);
    expect(result.texts).toEqual([]);
  });
});
