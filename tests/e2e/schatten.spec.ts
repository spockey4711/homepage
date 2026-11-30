import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Kölner Schatten (src/styles/schatten.css): the window shadows follow the sun over
// Cologne. The clock writes --sun-az and --sun-alt to <html>, CSS derives the rest.
// Read like a map, north up: morning shadows fall west (left), evening ones east (right).

const isDesktop = () => test.info().project.metadata.shell === "desktop";

/** A winter day in Cologne: sunrise about 08:20, sunset about 16:30. */
async function winterDay(page: Page) {
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00+01:00"));
}

/** The sun numbers and the derived horizontal shadow offset in px. */
function sun(page: Page) {
  return page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return {
      az: Number(cs.getPropertyValue("--sun-az")),
      alt: Number(cs.getPropertyValue("--sun-alt")),
      dx: parseFloat(cs.getPropertyValue("--sun-dx")),
    };
  });
}

/** The horizontal offset of a window's widest (last) shadow layer, in px. */
function lastShadowX(win: Locator) {
  return win.evaluate((el) => {
    const shadow = getComputedStyle(el).boxShadow;
    const last = shadow.split(/,(?![^(]*\))/).at(-1) ?? "";
    // A layer reads "<color> <x> <y> <blur> <spread>": x is the first length.
    const x = /(-?[\d.]+)px/.exec(last)?.[1];
    if (x === undefined) throw new Error(`no shadow offset in "${shadow}"`);
    return Number(x);
  });
}

const someWindow = (page: Page) =>
  page
    .locator(isDesktop() ? ".win" : ".space:not(.space-start) .win")
    .filter({ visible: true })
    .first();

test.describe("Kölner Schatten", () => {
  test("the boot script places the sun before the first paint", async ({
    page,
  }) => {
    await winterDay(page);
    // No app code at all: whatever is set now, the <head> script set on its own.
    await page.route("**/_next/static/chunks/**/*.js", (route) =>
      route.abort(),
    );
    await page.goto("/?zeit=09:00", { waitUntil: "domcontentloaded" });
    const morning = await sun(page);
    expect(morning.az).toBeGreaterThan(120);
    expect(morning.az).toBeLessThan(150);
    expect(morning.dx).toBeLessThan(-10);
  });

  test("morning shadows fall west, evening shadows east, noon ones short", async ({
    page,
  }) => {
    await winterDay(page);
    const win = someWindow(page);

    await page.goto("/?zeit=09:00");
    await expect.poll(() => lastShadowX(win)).toBeLessThan(-4);

    await page.goto("/?zeit=12:20");
    await expect
      .poll(async () => Math.abs((await sun(page)).dx))
      .toBeLessThan(3);

    await page.goto("/?zeit=15:45");
    await expect.poll(() => lastShadowX(win)).toBeGreaterThan(4);
  });

  test("at night the shadow is soft moonlight without a direction", async ({
    page,
  }) => {
    await winterDay(page);
    await page.goto("/?zeit=22:30");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
    const night = await sun(page);
    expect(night.alt).toBeLessThan(0);
    expect(night.dx).toBe(0);
  });

  test("the time slider moves the shadows live", async ({ page }) => {
    test.skip(!isDesktop(), "The slider sheet is covered by tageszeit.spec.ts");
    await winterDay(page);
    await page.goto("/?zeit=09:00");
    await page
      .locator('[data-shell="desktop"]')
      .getByRole("button", { name: /Uhrzeit in Köln/ })
      .click();
    const panel = page.getByRole("dialog", { name: /^Köln, / });
    const slider = panel.getByRole("slider", { name: /Uhrzeit vorspulen/ });

    await slider.fill(String(9 * 60));
    await expect.poll(async () => (await sun(page)).dx).toBeLessThan(-10);
    await slider.fill(String(15 * 60 + 45));
    await expect.poll(async () => (await sun(page)).dx).toBeGreaterThan(10);
  });

  test("Hell stands the sun at noon, Dunkel lays moonlight", async ({
    page,
  }) => {
    test.skip(
      !isDesktop(),
      "The switch itself is covered by tageszeit.spec.ts",
    );
    await page.clock.setFixedTime(new Date("2026-11-28T22:30:00+01:00"));
    await page.goto("/");
    await page
      .locator('[data-shell="desktop"]')
      .getByRole("button", { name: /Uhrzeit in Köln/ })
      .click();
    const panel = page.getByRole("dialog", { name: /^Köln, / });
    const radios = panel.getByRole("radiogroup", { name: "Tageszeit" });

    await radios.getByRole("radio", { name: "Hell" }).click();
    await expect.poll(async () => (await sun(page)).alt).toBeGreaterThan(10);
    expect(Math.abs((await sun(page)).az - 180)).toBeLessThan(5);

    await radios.getByRole("radio", { name: "Dunkel" }).click();
    await expect.poll(async () => (await sun(page)).alt).toBeLessThan(0);
  });

  test("keeps AA contrast in the long evening light", async ({ page }) => {
    await winterDay(page);
    await page.goto("/?zeit=15:45");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "dusk");
    // The warm shadow sits under glass and text; axe checks the whole page with it.
    const result = await new AxeBuilder({ page })
      .withRules(["color-contrast"])
      .analyze();
    const found = result.violations.flatMap((v) =>
      v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
    );
    expect(found).toEqual([]);
  });
});
