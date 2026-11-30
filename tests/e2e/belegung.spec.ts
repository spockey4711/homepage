import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { layers } from "@/content/micropad";

// "Tastenbelegung" (src/content/micropad.ts): the micro-pad's firmware keymap as an
// exploded stack of layer plates with callouts. Desktop opens it from the system menu,
// the phone from "Wohin?". An illustration only: no keyboard shortcuts on the site.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

const win = (page: Page) =>
  page.getByRole("dialog", { name: "Tastenbelegung" });
const tab = (page: Page, name: string) =>
  win(page).getByRole("tab", { name: new RegExp(`${name}$`) });
const callouts = (page: Page) =>
  win(page)
    .getByRole("list", { name: /^Belegung im Layer/ })
    .locator(":scope > li");

async function open(page: Page, zeit = "12:00") {
  await page.goto(`/?zeit=${zeit}`);
  if (isDesktop()) {
    await expect(
      page.locator('[data-shell="desktop"] [data-testid="clock"]'),
    ).toHaveText(zeit);
    await page.locator('[data-shell="desktop"] .mb-logo').click();
    await page.getByRole("button", { name: "Tastenbelegung" }).click();
  } else {
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    // Not in the resting panel (it must fit a phone): the search finds it.
    const wohin = page.getByRole("dialog", { name: "Wohin?" });
    await wohin.getByRole("searchbox").fill("Tastenbelegung");
    await wohin.getByRole("button", { name: /Tastenbelegung/ }).tap();
  }
  await expect(win(page)).toBeVisible();
}

test("shows every firmware layer, Agents first", async ({ page }) => {
  await open(page);
  await expect(win(page).getByRole("tab")).toHaveCount(layers.length);
  await expect(tab(page, "Agents")).toHaveAttribute("aria-selected", "true");
  await expect(callouts(page)).toHaveCount(layers[0]!.callouts.length);
  await expect(win(page).getByRole("tabpanel")).toContainText(
    "Push-to-talk für Wispr Flow",
  );
});

test("switching layers shows that layer's keys", async ({ page }) => {
  await open(page);
  if (isDesktop()) await tab(page, "Fenster").click();
  else await tab(page, "Fenster").tap();
  await expect(tab(page, "Fenster")).toHaveAttribute("aria-selected", "true");
  const panel = win(page).getByRole("tabpanel");
  await expect(panel).toContainText("AeroSpace: Workspace 1");
  await expect(panel).toContainText("⇧⌘4");
  await expect(panel).toContainText("Shottr: Bildschirmausschnitt");
  await expect(win(page)).toContainText("Wie Agents: A1, A2, A3");
  // Numbers on the keys match the list.
  await expect(win(page).locator(".bl-badge")).not.toHaveCount(0);
});

test.describe("desktop", () => {
  test.beforeEach(() =>
    test.skip(!isDesktop(), "system menu and leader lines: desktop"),
  );

  test("tabs work with the arrow keys, lines tie callouts to keys", async ({
    page,
  }) => {
    await open(page);
    await tab(page, "Agents").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Media")).toBeFocused();
    await expect(tab(page, "Media")).toHaveAttribute("aria-selected", "true");
    await expect(win(page).getByRole("tabpanel")).toContainText(
      "Systemlautstärke",
    );
    await page.keyboard.press("End");
    await expect(tab(page, "Meeting")).toHaveAttribute("aria-selected", "true");
    await expect(win(page)).toContainText("Aus: Joystick, C1, C2, C3, C4");
    const lines = win(page).locator(".bl-lines path");
    await expect(lines).toHaveCount(layers.at(-1)!.callouts.length);

    await page.keyboard.press("Escape");
    await expect(win(page)).toBeHidden();
    await expect(page.locator('[data-shell="desktop"] .mb-logo')).toBeFocused();
  });

  test("a click on a plate brings that layer forward", async ({ page }) => {
    await open(page);
    await win(page)
      .locator('[data-layer="dev"] .bl-glass')
      .dispatchEvent("click");
    await expect(tab(page, "Dev")).toHaveAttribute("aria-selected", "true");
  });

  test("single keys do nothing: the site has no shortcuts", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await page.keyboard.press("?");
    await page.keyboard.press(".");
    await expect(win(page)).toHaveCount(0);
    await expect(
      page.locator('[data-shell="desktop"] [data-testid="clock"]'),
    ).toHaveText("12:00");
  });
});

for (const zeit of ["07:30", "12:00", "17:00", "22:30"]) {
  test(`axe clean at ${zeit}`, async ({ page }) => {
    await open(page, zeit);
    const result = await new AxeBuilder({ page })
      .include('[data-win="belegung"]')
      .analyze();
    expect(result.violations).toEqual([]);
  });
}
