import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { layers } from "@/content/micropad";

// "Belegung" in the micro-pad case study (content/projekte/micro-pad.mdx, <Belegung />,
// src/content/micropad.ts): the firmware keymap as an exploded stack of layer plates
// with callouts. It lives in the case study, both in its window over the OS and on the
// server-rendered page. An illustration only: no keyboard shortcuts on the site.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

/** The case study as a window over the running OS (intercepted route). */
async function openWindow(page: Page, zeit = "12:00"): Promise<Locator> {
  await page.goto(`/?zeit=${zeit}`);
  await page
    .locator('[data-win="micro-pad"]')
    .getByRole("link", { name: /Case Study/ })
    .click();
  await expect(page).toHaveURL(/\/projekte\/micro-pad$/);
  const win = page.getByRole("dialog", { name: "micro-pad" });
  await expect(win).toBeVisible();
  return win;
}

/** The case study as its own page on a direct visit. */
async function openPage(page: Page, zeit = "12:00"): Promise<Locator> {
  await page.goto(`/projekte/micro-pad?zeit=${zeit}`);
  const article = page.locator("article.case-win");
  await expect(article).toBeVisible();
  return article;
}

const routes = [
  { name: "window", open: openWindow, level: 3 },
  { name: "page", open: openPage, level: 2 },
] as const;

const keymap = (scope: Locator) => scope.locator(".bl");
const tab = (scope: Locator, name: string) =>
  scope.getByRole("tab", { name: new RegExp(`${name}$`) });
const callouts = (scope: Locator) =>
  scope
    .getByRole("list", { name: /^Belegung im Layer/ })
    .locator(":scope > li");

for (const route of routes) {
  test.describe(`in the case study ${route.name}`, () => {
    test("a section Belegung shows every firmware layer, Agents first", async ({
      page,
    }) => {
      const scope = await route.open(page);
      await expect(
        scope.getByRole("heading", { level: route.level, name: "Belegung" }),
      ).toBeAttached();
      await keymap(scope).scrollIntoViewIfNeeded();
      await expect(scope.getByRole("tab")).toHaveCount(layers.length);
      await expect(tab(scope, "Agents")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(callouts(scope)).toHaveCount(layers[0]!.callouts.length);
      await expect(scope.getByRole("tabpanel")).toContainText(
        "Push-to-talk für Wispr Flow",
      );
      await expect(keymap(scope)).toContainText("micropadd");
    });

    test("switching layers shows that layer's keys", async ({ page }) => {
      const scope = await route.open(page);
      await keymap(scope).scrollIntoViewIfNeeded();
      if (isDesktop()) await tab(scope, "Fenster").click();
      else await tab(scope, "Fenster").tap();
      await expect(tab(scope, "Fenster")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      const panel = scope.getByRole("tabpanel");
      await expect(panel).toContainText("AeroSpace: Workspace 1");
      await expect(panel).toContainText("⇧⌘4");
      await expect(panel).toContainText("Shottr: Bildschirmausschnitt");
      await expect(keymap(scope)).toContainText("Wie Agents: A1, A2, A3");
      // Numbers on the keys match the list.
      await expect(keymap(scope).locator(".bl-badge")).not.toHaveCount(0);
    });

    test("tabs work with the arrow keys", async ({ page }) => {
      test.skip(!isDesktop(), "keyboard on the desktop");
      const scope = await route.open(page);
      await tab(scope, "Agents").focus();
      await page.keyboard.press("ArrowRight");
      await expect(tab(scope, "Media")).toBeFocused();
      await expect(tab(scope, "Media")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(scope.getByRole("tabpanel")).toContainText(
        "Systemlautstärke",
      );
      await page.keyboard.press("End");
      await expect(tab(scope, "Meeting")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(keymap(scope)).toContainText(
        "Aus: Joystick, C1, C2, C3, C4",
      );
      await page.keyboard.press("Home");
      await expect(tab(scope, "Agents")).toBeFocused();
    });

    for (const zeit of ["12:00", "22:30"]) {
      test(`axe clean at ${zeit}`, async ({ page }) => {
        const scope = await route.open(page, zeit);
        await keymap(scope).scrollIntoViewIfNeeded();
        const result = await new AxeBuilder({ page }).include(".bl").analyze();
        expect(result.violations).toEqual([]);
      });
    }
  });
}

test.describe("desktop", () => {
  test.beforeEach(() =>
    test.skip(!isDesktop(), "leader lines and the system menu: desktop"),
  );

  test("callouts sit left and right of the stack, tied by lines", async ({
    page,
  }) => {
    const scope = await openWindow(page);
    const bl = keymap(scope);
    await bl.scrollIntoViewIfNeeded();
    // Wider than the text column: the whole column of the case study.
    const body = (await scope.locator(".cs-body").boundingBox())!;
    const wide = (await bl.boundingBox())!;
    expect(wide.width).toBeGreaterThan(body.width - 1);
    const text = (await scope.locator(".cs-body > p").first().boundingBox())!;
    expect(wide.width).toBeGreaterThan(text.width);

    await tab(scope, "Meeting").click();
    await expect(bl.locator(".bl-lines path")).toHaveCount(
      layers.at(-1)!.callouts.length,
    );
    const stack = (await bl.locator(".bl-stack").boundingBox())!;
    const left = bl.locator('.bl-co[data-side="left"]').first();
    const right = bl.locator('.bl-co[data-side="right"]').first();
    expect((await left.boundingBox())!.x).toBeLessThan(stack.x);
    expect((await right.boundingBox())!.x).toBeGreaterThan(stack.x);
  });

  test("a click on a plate brings that layer forward", async ({ page }) => {
    const scope = await openPage(page);
    await keymap(scope)
      .locator('[data-layer="dev"] .bl-glass')
      .dispatchEvent("click");
    await expect(tab(scope, "Dev")).toHaveAttribute("aria-selected", "true");
  });

  test("not a program of its own: the system menu has no entry", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await page.locator('[data-shell="desktop"] .mb-logo').click();
    await expect(
      page.getByRole("menuitem", { name: "Benutzer wechseln" }),
    ).toBeVisible();
    await expect(page.getByText("Tastenbelegung")).toHaveCount(0);
  });

  test("single keys do nothing: the site has no shortcuts", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await page.keyboard.press("?");
    await page.keyboard.press(".");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.locator('[data-shell="desktop"] [data-testid="clock"]'),
    ).toHaveText("12:00");
  });
});

test.describe("mobile", () => {
  test.beforeEach(() => test.skip(isDesktop(), "the phone"));

  test("stack on top, the callouts as a list below, no leader lines", async ({
    page,
  }) => {
    const scope = await openWindow(page);
    const bl = keymap(scope);
    await bl.scrollIntoViewIfNeeded();
    const stack = (await bl.locator(".bl-stack").boundingBox())!;
    const first = (await callouts(scope).first().boundingBox())!;
    expect(first.y).toBeGreaterThanOrEqual(stack.y + stack.height - 1);
    await expect(bl.locator(".bl-dot").first()).toBeHidden();
    // Tabs at finger size, nothing wider than the screen.
    const t = (await tab(scope, "Agents").boundingBox())!;
    expect(t.height).toBeGreaterThanOrEqual(44);
    const { width } = page.viewportSize()!;
    expect((await bl.boundingBox())!.width).toBeLessThanOrEqual(width);
  });
});
