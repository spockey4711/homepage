import { expect, test, type Page } from "@playwright/test";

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
