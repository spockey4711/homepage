import { expect, test, type Page } from "@playwright/test";

import { PAGES } from "../support/pages";

// First load on slow connections: the LCP shot is requested at once, and the layout
// stays put while the web fonts swap in (src/styles/fonts.css).

test("the first work shot loads at once, the others lazily", async ({
  page,
}) => {
  await page.goto("/");
  const shots = await page.locator(".space-work .shot img").all();
  expect(shots.length).toBeGreaterThan(1);
  for (const [i, img] of shots.entries()) {
    await expect(img).toHaveAttribute("loading", i === 0 ? "eager" : "lazy");
  }
});

const BOXES = [".space-start", ".win-welcome", ".name"];

async function boxes(page: Page) {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(
    (selectors) =>
      selectors.map((s) => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return r ? { s, top: r.top, height: r.height } : { s };
      }),
    BOXES,
  );
}

test("the fallback fonts keep the hero in place", async ({ page }) => {
  const arial = await page.evaluate(() =>
    new FontFace("probe", "local(Arial)").load().then(
      () => true,
      () => false,
    ),
  );
  test.skip(!arial, "the fallback faces are scaled for Arial");

  const web = await boxes(page);
  await page.route(/\.woff2$/, (route) => route.abort());
  const fallback = await boxes(page);
  // Within 5 px: the fallback only has to keep lines from rewrapping.
  expect(fallback).toHaveLength(web.length);
  for (const [i, box] of web.entries()) {
    const fb = fallback[i];
    expect(fb?.top, `${box.s} top`).toBeCloseTo(box.top ?? NaN, -1);
    expect(fb?.height, `${box.s} height`).toBeCloseTo(box.height ?? NaN, -1);
  }
});

// The web fonts are split into a preloaded core and a rest for other characters
// (scripts/font-subsets.py). The start page must get by with the core: a rest file here
// means its text gained a character outside the core, which then waits for a second font
// download. Add the character to CORE in the script instead.
test("the start page loads only the core of each web font", async ({
  page,
}) => {
  const fonts = new Map<string, number>();
  page.on("response", async (response) => {
    if (!response.url().endsWith(".woff2")) return;
    const body = await response.body().catch(() => Buffer.alloc(0));
    fonts.set(new URL(response.url()).pathname, body.length);
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => [...fonts.keys()].filter((f) => f.includes("_core")).length)
    .toBe(2);

  const files = [...fonts.keys()];
  expect(
    files.filter((f) => f.includes("_rest")),
    "rest files",
  ).toEqual([]);
  // Both cores together, measured as served (HOME-5: 186 KB before the split).
  const bytes = [...fonts.values()].reduce((a, b) => a + b, 0);
  expect(bytes, "font bytes on the start page").toBeLessThan(150 * 1024);
});

// The same for every other page (HOME-125): Bricolage leaves the code symbols (@, +, #
// and the like) to its 45 KB rest, so a heading with one of them waits for a second
// download. Desktop and mobile render different text, so both projects run it.
test("no page loads the rest of a web font", async ({ page }) => {
  test.setTimeout(PAGES.length * 6_000);
  const rest: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("_rest")) rest.push(page.url());
  });
  for (const path of PAGES) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
  }
  expect(rest, "pages that loaded a rest file").toEqual([]);
});
