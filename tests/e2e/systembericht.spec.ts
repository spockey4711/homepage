import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { cvPdf } from "@/config/site";

// "Systembericht": the CV as a system report, opened from "Über dieses System". A
// source list of categories (arrow keys, Home, End, type-ahead) and a table per
// category; "Bericht sichern" downloads the CV PDF.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

const about = (page: Page) =>
  page.getByRole("dialog", { name: "Über dieses System" });
const report = (page: Page) =>
  page.getByRole("dialog", { name: "Systembericht" });
const list = (page: Page) =>
  report(page).getByRole("listbox", { name: "Kategorien" });

/** Opens "Über dieses System": system menu on the desktop, footer on the phone. */
async function openAbout(page: Page, zeit: string | null = "12:00") {
  if (zeit) await page.goto(`/?zeit=${zeit}`);
  if (isDesktop()) {
    await page.locator('[data-shell="desktop"] .mb-logo').click();
    await page.locator(".sysmenu").getByText("Über dieses System").click();
  } else {
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: /ywOS 1\.0 · personal runtime/ })
      .click();
  }
  await expect(about(page)).toBeVisible();
}

async function openReport(page: Page, zeit?: string | null) {
  await openAbout(page, zeit);
  await about(page)
    .getByRole("button", { name: /^Systembericht/ })
    .click();
  await expect(report(page)).toBeVisible();
}

test.describe("Systembericht", () => {
  test("opens from Über dieses System with the overview", async ({ page }) => {
    await openReport(page);
    // The desktop keeps the about window open beside it; the phone swaps the sheet.
    if (isDesktop()) await expect(about(page)).toBeVisible();
    else await expect(about(page)).toHaveCount(0);
    await expect(
      list(page).getByRole("option", { name: "Übersicht" }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      report(page).getByRole("heading", { name: "Übersicht" }),
    ).toBeVisible();
    await expect(report(page)).toContainText("Yannik Wünker");
    await expect(report(page)).toContainText(
      "Institut der deutschen Wirtschaft",
    );
  });

  test("the category list works like a native list", async ({ page }) => {
    await openReport(page);
    const option = (name: string) => list(page).getByRole("option", { name });
    await option("Übersicht").focus();

    await page.keyboard.press("ArrowDown");
    await expect(option("Ausbildung")).toBeFocused();
    await expect(option("Ausbildung")).toHaveAttribute("aria-selected", "true");
    await expect(
      report(page).getByRole("heading", { name: "Ausbildung" }),
    ).toBeVisible();
    await expect(report(page).getByRole("table")).toContainText(
      "Gymnasium Odenthal",
    );

    await page.keyboard.press("End");
    await expect(option("Programme")).toBeFocused();
    await expect(report(page).getByRole("table")).toContainText("Fuelivo");

    await page.keyboard.press("Home");
    await expect(option("Übersicht")).toBeFocused();

    // Type-ahead: "sp" lands on Sprachen, a second "s" moves on to Sport.
    await page.keyboard.type("sp");
    await expect(option("Sprachen")).toBeFocused();
    await expect(report(page).locator(".ph").first()).toHaveText("[Sprache]");
    await page.waitForTimeout(700);
    await page.keyboard.press("s");
    await expect(option("Sport")).toBeFocused();
    await expect(report(page)).toContainText("3:55 h");

    // Only the selected option is in the tab order.
    await expect(list(page).locator('[tabindex="0"]')).toHaveCount(1);

    // A click selects too.
    await option("Werkzeuge").click();
    await expect(option("Werkzeuge")).toHaveAttribute("aria-selected", "true");
    await expect(report(page).getByRole("table")).toContainText("Python");
  });

  test("Bericht sichern downloads the CV PDF", async ({ page, request }) => {
    await openReport(page);
    const save = report(page).getByRole("link", { name: /^Bericht sichern/ });
    await expect(save).toHaveAttribute("href", cvPdf.de);
    await expect(save).toHaveAttribute("download", "");
    const res = await request.get(cvPdf.de);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });

  test("Escape closes it", async ({ page }) => {
    await openReport(page);
    await report(page).getByRole("option", { name: "Übersicht" }).focus();
    await page.keyboard.press("Escape");
    await expect(report(page)).toHaveCount(0);
    if (isDesktop()) {
      // Focus goes back to the button that opened it.
      await expect(
        about(page).getByRole("button", { name: /^Systembericht/ }),
      ).toBeFocused();
    }
  });

  test("on the phone it is a sheet that Back closes", async ({ page }) => {
    test.skip(isDesktop(), "mobile shell only");
    await page.goto("/?zeit=12:00");
    const entries = await page.evaluate(() => history.length);
    await openReport(page, null);
    const sheet = report(page);
    await expect(sheet).toHaveAttribute("aria-modal", "true");
    // The about sheet is gone once its closing animation ends; the page stays locked
    // under the report and focus stays in it.
    await expect(about(page)).toHaveCount(0);
    await expect(page.locator("#main")).toHaveJSProperty("inert", true);
    await expect(page.locator(".foot")).toHaveJSProperty("inert", true);
    await expect(
      sheet.getByRole("heading", { name: "Systembericht" }),
    ).toBeFocused();
    // The report took over the about sheet's history entry: one Back leaves it.
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);
    const option = (name: string) => list(page).getByRole("option", { name });
    await option("Übersicht").focus();
    await page.keyboard.press("ArrowRight");
    await expect(option("Ausbildung")).toBeFocused();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator("#main")).toHaveJSProperty("inert", false);
  });

  for (const zeit of ["12:00", "22:30"]) {
    test(`has no axe violations at ${zeit}`, async ({ page }) => {
      await openReport(page, zeit);
      const option = (name: string) => list(page).getByRole("option", { name });
      for (const name of ["Übersicht", "Sport", "Programme"]) {
        await option(name).click();
        const result = await new AxeBuilder({ page })
          .include('[data-win="bericht"]')
          .analyze();
        const found = result.violations.flatMap((v) =>
          v.nodes.map(
            (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
          ),
        );
        expect(found, name).toEqual([]);
      }
    });
  }
});
