import { expect, test, type Browser, type Page } from "@playwright/test";

import { dockItems } from "@/config/navigation";

import { deadControls, openPage, trainingBoxes } from "../support/no-js";
import { PAGES } from "../support/pages";

// The desktop without JavaScript (docs/QUALITAET.md, B2, docs/adr/0010): server-rendered,
// every section readable, every way out a link that works. Nothing may wait for
// hydration to become visible, and nothing may look like a control that cannot do
// anything.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "desktop",
    "the desktop shell",
  );
});

const open = (browser: Browser, javaScriptEnabled: boolean) =>
  openPage(browser, "/", javaScriptEnabled);

/**
 * Text that is in the layout but cannot be seen: an element or one of its ancestors at
 * opacity 0 or visibility hidden. Assistive-tech-only text does not count.
 */
function invisibleText(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      const own = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim())
        .join("");
      if (!own || el.closest(".sr-only, [hidden], noscript, .cat")) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      let hidden = getComputedStyle(el).visibility === "hidden";
      for (let a: HTMLElement | null = el; a && !hidden; a = a.parentElement)
        hidden = getComputedStyle(a).opacity === "0";
      if (hidden)
        found.push(`${el.className || el.tagName}: ${own.slice(0, 30)}`);
    }
    return found.sort();
  });
}

test("shows the same text as with script", async ({ browser }) => {
  const withJs = await open(browser, true);
  // The loading screen and window animations are done once the page is idle.
  await withJs.page.waitForLoadState("networkidle");
  const reference = await invisibleText(withJs.page);
  await withJs.context.close();

  const { context, page } = await open(browser, false);
  await expect(
    page.getByRole("heading", { level: 1, name: "Yannik Wünker" }),
  ).toBeVisible();
  for (const { anchor } of dockItems)
    await expect(page.locator(`#${anchor}`)).toBeVisible();
  expect(await invisibleText(page)).toEqual(reference);
  await context.close();
});

test("offers only controls that work", async ({ browser }) => {
  const { context, page } = await open(browser, false);
  // Apps open as windows, which needs script: their launchers step aside.
  const launchers = page.locator('button.icon[aria-haspopup="dialog"]');
  expect(await launchers.count()).toBeGreaterThan(0);
  for (const launcher of await launchers.all())
    await expect(launcher).toBeHidden();
  // The time machine has a page of its own; its icon leads there instead.
  const icons = page.getByRole("list", { name: "Schnellzugriff" });
  await expect(
    icons.getByRole("link", {
      name: /^Zeitmaschine, \d+ Versionen dieser Seite$/,
    }),
  ).toHaveAttribute("href", "/zeitmaschine");
  await context.close();
});

test("leaves no dead control on any page", async ({ browser }) => {
  const { context, page } = await open(browser, false);
  const dead: string[] = [];
  for (const path of ["/", ...PAGES]) {
    await page.goto(path);
    for (const control of await deadControls(page))
      dead.push(`${path} ${control}`);
  }
  expect(dead).toEqual([]);
  await context.close();
});

test("shows the training boxes only with script", async ({ browser }) => {
  // Without script the numbers never stream in (docs/adr/0006): no "--" for good.
  const off = await open(browser, false);
  for (const box of trainingBoxes(off.page, "desktop"))
    await expect(box.filter({ visible: true })).toHaveCount(0);
  await off.context.close();

  const on = await open(browser, true);
  for (const box of trainingBoxes(on.page, "desktop"))
    await expect(box).toBeVisible();
  await expect(on.page.locator(".menubar .mb-load")).toHaveAccessibleName(
    /^Last \d+: /,
  );
  await on.context.close();
});

test("navigates by links", async ({ browser }) => {
  const { context, page } = await open(browser, false);
  const dock = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(dock.getByRole("link")).toHaveCount(dockItems.length);
  await dock.getByRole("link", { name: "Kontakt" }).click();
  await expect(page).toHaveURL(/\/#kontakt$/);
  await expect(page.locator("#kontakt")).toBeInViewport();

  await page
    .locator("#arbeit")
    .getByRole("link", { name: "Case Study" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/projekte\/[\w-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: /^Zeitmaschine, / }).click();
  await expect(page).toHaveURL(/\/zeitmaschine$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Zeitmaschine" }),
  ).toBeVisible();
  await context.close();
});
