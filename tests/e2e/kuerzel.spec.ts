import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// "Tastaturkürzel" (src/content/kuerzel.ts): the micro-pad as the shortcut overview.
// Desktop only: the shortcuts work on any keyboard, the window opens from the system
// menu and with "?". The phone has no keyboard shortcuts and no entry for them.

const desktopOnly = () =>
  test.skip(test.info().project.name !== "desktop", "desktop shell only");

const win = (page: Page) =>
  page.getByRole("dialog", { name: "Tastaturkürzel" });
const clock = (page: Page) =>
  page.locator('[data-shell="desktop"] [data-testid="clock"]');

/** At noon by `?zeit=`, once the OS is hydrated (the clock shows a time). */
async function ready(page: Page) {
  await page.goto("/?zeit=12:00");
  await expect(clock(page)).toHaveText("12:00");
}

test.describe("desktop", () => {
  test.beforeEach(() => desktopOnly());

  test("opens from the system menu, axe clean, Escape closes", async ({
    page,
  }) => {
    await ready(page);
    const menu = page.locator('[data-shell="desktop"] .mb-logo');
    await menu.click();
    const item = page.getByRole("button", { name: "Tastaturkürzel" });
    await expect(item).toHaveAttribute("aria-keyshortcuts", "?");
    await item.click();
    await expect(win(page)).toBeVisible();
    await expect(
      win(page).getByRole("group", { name: "micro-pad" }),
    ).toBeVisible();
    await expect(win(page).locator(".kz-key")).toHaveCount(14);
    await expect(
      win(page).getByRole("button", { name: "Zeitmaschine" }),
    ).toHaveAttribute("aria-keyshortcuts", "z");

    const result = await new AxeBuilder({ page })
      .include('[data-win="kuerzel"]')
      .analyze();
    expect(result.violations).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(win(page)).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test("? toggles the window, a pressed shortcut lights its key", async ({
    page,
  }) => {
    await ready(page);
    await page.keyboard.press("?");
    await expect(win(page)).toBeVisible();

    await page.keyboard.press("2");
    await expect(page.locator('[data-part="arbeit"]')).toHaveClass(/is-lit/);
    await expect(
      page.locator('[data-shell="desktop"] [data-testid="space-label"]'),
    ).toHaveText("Arbeit");

    await page.keyboard.press("?");
    await expect(win(page)).toBeHidden();
  });

  test("the encoder and , . scrub the Cologne clock", async ({ page }) => {
    await ready(page);
    await page.keyboard.press(".");
    await expect(clock(page)).toHaveText("12:30");
    await page.keyboard.press(",");
    await page.keyboard.press(",");
    await expect(clock(page)).toHaveText("11:30");

    await page.keyboard.press("?");
    const encoder = win(page).getByRole("slider", { name: /Drehregler/ });
    await expect(encoder).toHaveAttribute("aria-valuetext", "11:30");
    await encoder.focus();
    await page.keyboard.press("ArrowRight");
    await expect(clock(page)).toHaveText("11:35");
    await expect(page.locator('[data-part="encoder"]')).toHaveClass(/is-lit/);
    await page.keyboard.press("PageUp");
    await expect(clock(page)).toHaveText("12:35");

    // The wheel turns it, without scrolling the page.
    const box = (await encoder.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    const scrollY = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, -40);
    await expect(clock(page)).toHaveText("12:40");
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);

    // A quarter turn clockwise by drag: 30 minutes.
    const r = box.width / 2 - 4;
    await page.mouse.move(cx, cy - r);
    await page.mouse.down();
    for (let deg = 0; deg <= 90; deg += 10) {
      const a = ((deg - 90) * Math.PI) / 180;
      await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    await page.mouse.up();
    await expect(clock(page)).toHaveText("13:10");

    await page.keyboard.press("e");
    await expect(clock(page)).not.toHaveText("13:10");
    await expect(page.getByTestId("kuerzel-status")).toHaveText("Echte Zeit");
  });

  test("T and a click on the encoder switch the time of day", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(clock(page)).not.toHaveText("--:--");
    await page.keyboard.press("t");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "day");
    await expect(page.getByTestId("kuerzel-status")).toHaveText(
      "Tageszeit Hell",
    );
    await page.keyboard.press("?");
    await win(page)
      .getByRole("slider", { name: /Drehregler/ })
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
  });

  test("keys never fire while typing, with modifiers or when switched off", async ({
    page,
  }) => {
    await ready(page);
    await page.evaluate(() => {
      const input = document.createElement("input");
      input.id = "probe";
      document.body.append(input);
    });
    await page.locator("#probe").fill("");
    await page.locator("#probe").pressSequentially("a.?2");
    await expect(page.locator("#probe")).toHaveValue("a.?2");
    await expect(clock(page)).toHaveText("12:00");
    await expect(win(page)).toBeHidden();
    await page.locator("#probe").blur();

    await page.keyboard.press("Alt+.");
    await expect(clock(page)).toHaveText("12:00");

    await page.keyboard.press("?");
    const toggle = win(page).getByRole("switch", {
      name: "Kürzel auf der Tastatur",
    });
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await page.keyboard.press(".");
    await expect(clock(page)).toHaveText("12:00");
    // The pad itself still works with the mouse.
    await win(page).getByRole("button", { name: "Fenster anordnen" }).click();
    await toggle.check();
    await page.keyboard.press(".");
    await expect(clock(page)).toHaveText("12:30");
  });

  for (const zeit of ["07:30", "17:00", "22:30"]) {
    test(`axe clean at ${zeit}`, async ({ page }) => {
      await page.goto(`/?zeit=${zeit}`);
      await expect(clock(page)).toHaveText(zeit);
      await page.keyboard.press("?");
      await expect(win(page)).toBeVisible();
      const result = await new AxeBuilder({ page })
        .include('[data-win="kuerzel"]')
        .analyze();
      expect(result.violations).toEqual([]);
    });
  }

  test("no claim that the pad drives the site: the note is Yannik's", async ({
    page,
  }) => {
    await ready(page);
    await page.keyboard.press("?");
    await expect(win(page).locator(".kz-note")).toBeVisible();
    await expect(
      win(page).getByRole("link", { name: "Case Study micro-pad" }),
    ).toHaveAttribute("href", "/projekte/micro-pad");
  });
});

test("mobile has no shortcuts and no entry", async ({ page }) => {
  test.skip(test.info().project.name !== "mobile", "mobile shell only");
  await page.goto("/?zeit=12:00");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("?");
  await page.keyboard.press(".");
  await expect(win(page)).toHaveCount(0);
  // The desktop chrome is in the HTML too, hidden by CSS: nothing of it shows here.
  await expect(
    page.getByText("Tastaturkürzel").filter({ visible: true }),
  ).toHaveCount(0);
});
