import { expect, test, type Page } from "@playwright/test";

import { zeitLabel, zeitVersions } from "@/content/zeitmaschine";

// The time machine: the old browser as an archive of every homepage so far. Desktop: a
// window over the OS. Mobile: the page /zeitmaschine (server-rendered).

const shellOf = () => String(test.info().project.metadata.shell);
const desktopOnly = () =>
  test.skip(test.info().project.name !== "desktop", "desktop shell only");
const mobileOnly = () => test.skip(shellOf() !== "mobile", "mobile shell only");

const machine = (page: Page) =>
  page.getByRole("dialog", { name: "Zeitmaschine" });
const marks = (page: Page) =>
  page.getByRole("navigation", { name: "Versionen" });

test.describe("time machine window", () => {
  test.beforeEach(desktopOnly);

  async function open(page: Page) {
    await page.goto("/");
    await page
      .getByRole("button", {
        name: `Zeitmaschine, ${zeitVersions.length} Versionen dieser Seite`,
      })
      .click();
    await expect(machine(page)).toBeVisible();
  }

  test("starts in 2001 with the page itself, the only thing it frames", async ({
    page,
  }) => {
    await open(page);
    const win = machine(page);
    await expect(win.locator(".zm-address")).toContainText(
      "http://www.yannikwuenker.de/",
    );
    await expect(
      page
        .frameLocator('iframe[title="yannikwuenker.de, Stand 2001"]')
        .getByRole("heading", { level: 1, name: "Yannik Wünker" }),
    ).toBeVisible();
    await expect(win.getByText("Yannik war damals minus 5")).toBeVisible();
    // No frame points anywhere but this site.
    const srcs = await win
      .locator("iframe")
      .evaluateAll((fs) => fs.map((f) => (f as HTMLIFrameElement).src));
    for (const src of srcs) expect(new URL(src).pathname).toBe("/2001");
  });

  test("bookmarks list every version in order and switch to it", async ({
    page,
  }) => {
    await open(page);
    const win = machine(page);
    await expect(marks(page).getByRole("button")).toHaveText(
      zeitVersions.map(zeitLabel),
    );
    await marks(page).getByRole("button", { name: "2026 · Pressroom" }).click();
    await expect(
      marks(page).getByRole("button", { name: "2026 · Pressroom" }),
    ).toHaveAttribute("aria-current", "true");
    await expect(win.locator(".zm-address")).toContainText(
      "https://yannikwuenker.de/",
    );
    await expect(win.locator(".zm-year")).toHaveText(", Stand 2026");
    await expect(win.getByRole("img", { name: /^Pressroom:/ })).toBeVisible();
    await expect(
      win.getByText("[1 Satz zu dieser Version, Yannik]"),
    ).toBeVisible();
    await expect(win.locator("iframe")).toHaveCount(0);

    await marks(page).getByRole("button", { name: `heute · ywOS` }).click();
    await expect(win.getByText("Du bist gerade hier")).toBeVisible();
  });

  test("Back and Forward step through the versions", async ({ page }) => {
    await open(page);
    const win = machine(page);
    const back = win.getByRole("button", { name: "Zurück" });
    const fwd = win.getByRole("button", { name: "Vor" });
    await expect(back).toBeDisabled();
    await fwd.click();
    await expect(win.locator(".zm-address")).toContainText("2025");
    await fwd.click();
    await expect(win.getByText("nach 1 Tag abgebrochen")).toBeVisible();
    await back.click();
    await expect(
      marks(page).getByRole("button", { name: "2025 · Webpage" }),
    ).toHaveAttribute("aria-current", "true");
    // From the second version to the last.
    for (let i = 2; i < zeitVersions.length; i++) await fwd.click();
    await expect(fwd).toBeDisabled();
    await expect(win.getByText("Du bist gerade hier")).toBeVisible();
  });

  test("the garage opens live in a new tab", async ({ page }) => {
    await open(page);
    await marks(page).getByRole("button", { name: "2026 · Garage" }).click();
    const live = machine(page).getByRole("link", { name: /^live öffnen/ });
    await expect(live).toHaveAttribute(
      "href",
      "https://garage.yannikwuenker.de",
    );
    await expect(live).toHaveAttribute("target", "_blank");
  });

  test("the trash opens each old portfolio at its version", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Papierkorb, / }).click();
    const trash = page.getByRole("dialog", { name: "Papierkorb" });
    // Keyboard: the time machine window may cover the trash.
    await trash
      .getByRole("link", { name: "Öffnen (Portfolio)" })
      .press("Enter");
    await expect(page).toHaveURL(/\/$/);
    await expect(
      marks(page).getByRole("button", { name: "2026 · Portfolio (Astro)" }),
    ).toHaveAttribute("aria-current", "true");
    await trash
      .getByRole("link", { name: "Öffnen (portfolio-garage)" })
      .press("Enter");
    await expect(
      marks(page).getByRole("button", { name: "2026 · Garage" }),
    ).toHaveAttribute("aria-current", "true");
    // Emptying is still refused.
    await trash
      .getByRole("button", { name: "Papierkorb leeren" })
      .press("Enter");
    await expect(trash.getByRole("status")).toHaveText(
      "Geht nicht: portfolio-garage ist noch geöffnet.",
    );
  });
});

test.describe("time machine page", { tag: "@mobile" }, () => {
  test("is server-rendered with the picker on top", async ({ browser }) => {
    const context = await browser.newContext({
      ...test.info().project.use,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/zeitmaschine");
    await expect(page).toHaveTitle(/^Zeitmaschine, 2001/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Zeitmaschine" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "2001" }),
    ).toBeVisible();
    await expect(marks(page).getByRole("link")).toHaveText(
      zeitVersions.map(zeitLabel),
    );
    await expect(
      marks(page).getByRole("link", { name: "2001", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    // 2001 stays reachable as a page of its own.
    await expect(
      page.getByRole("link", { name: "Seite öffnen" }),
    ).toHaveAttribute("href", "/2001");
    // The picker sits above the version.
    const pickerY = (await marks(page).boundingBox())!.y;
    const titleY = (await page
      .getByRole("heading", { level: 2 })
      .boundingBox())!.y;
    expect(pickerY).toBeLessThan(titleY);
    await context.close();
  });

  test("switches versions and steps with Back and Forward", async ({
    page,
  }) => {
    await page.goto("/zeitmaschine/webpage");
    await expect(
      page.getByRole("heading", { level: 2, name: "2025 · Webpage" }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: /^Die Webpage/ })).toBeVisible();
    await page
      .getByRole("link", { name: "Vor: 2026 · Portfolio (Astro)" })
      .click();
    await expect(page).toHaveURL(/\/zeitmaschine\/astro$/);
    await expect(page.getByText("nach 1 Tag abgebrochen")).toBeVisible();
    await page.getByRole("link", { name: "Zurück: 2025 · Webpage" }).click();
    await expect(page).toHaveURL(/\/zeitmaschine\/webpage$/);
    await marks(page).getByRole("link", { name: "2026 · Garage" }).click();
    await expect(page).toHaveURL(/\/zeitmaschine\/garage$/);
    await expect(
      page.getByRole("link", { name: /^live öffnen/ }),
    ).toHaveAttribute("target", "_blank");
  });

  test("ends today, with nothing to step forward to", async ({ page }) => {
    await page.goto("/zeitmaschine/ywos");
    await expect(page.getByText("Du bist gerade hier")).toBeVisible();
    await expect(page.locator(".zm-next")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("every version label in the picker is whole and in view", async ({
    page,
  }) => {
    mobileOnly();
    await page.goto("/zeitmaschine");
    const marks = page.locator(".zm-marks .zm-mark");
    await expect(marks).toHaveCount(zeitVersions.length);
    for (const mark of await marks.all()) {
      await expect(mark).toBeInViewport({ ratio: 1 });
      // Not cut inside: the label fits its own box.
      expect(
        await mark.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    }
  });

  test("unknown versions are a 404", async ({ page }) => {
    const res = await page.goto("/zeitmaschine/1999");
    expect(res?.status()).toBe(404);
  });

  test("Wohin leads there, the back pill leads home", async ({ page }) => {
    mobileOnly();
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    const panel = page.getByRole("dialog", { name: "Wohin?" });
    await panel.getByRole("link", { name: "Zeitmaschine" }).tap();
    await expect(page).toHaveURL(/\/zeitmaschine$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Zeitmaschine" }),
    ).toBeVisible();
    // The back pill takes the ywOS pill's place.
    await expect(
      page.getByRole("button", { name: /^ywOS, Wohin\?/ }),
    ).toBeHidden();
    await page.getByRole("link", { name: "Zurück", exact: true }).tap();
    await expect(page).toHaveURL(/\/$/);
  });

  test("the trash opens each old portfolio at its version", async ({
    page,
  }) => {
    mobileOnly();
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    await page
      .getByRole("dialog", { name: "Wohin?" })
      .getByRole("button", { name: "Papierkorb" })
      .tap();
    const trash = page.getByRole("dialog", { name: "Papierkorb" });
    await trash.getByRole("link", { name: "Öffnen (Portfolio2)" }).tap();
    await expect(page).toHaveURL(/\/zeitmaschine\/pressroom$/);
    await expect(
      page.getByRole("heading", { level: 2, name: "2026 · Pressroom" }),
    ).toBeVisible();
    await expect(trash).toHaveCount(0);
  });
});

test.describe("the 2001 page", { tag: "@mobile" }, () => {
  test("lists only released projects and nothing paused", async ({ page }) => {
    await page.goto("/2001");
    // tests/unit/content.test.ts checks the rows against the Finder data (whose
    // image imports Playwright cannot load).
    const dir = page.locator("table.dir tbody tr[data-folder]");
    await expect(dir.first()).toBeVisible();
    const body = page.locator("body");
    await expect(body).not.toContainText(
      /privates-projekt|privates-projekt|privates-projekt|faden\/|abend\/|privates-projekt|privates-projekt|privates-projekt|privates-projekt|privates-projekt|privates-projekt/i,
    );
    await expect(body).not.toContainText(/pausiert/i);
    await expect(page.locator(".construction")).toHaveCount(0);
  });

  test("shows the visitor counter without storing anything for it", async ({
    page,
  }) => {
    await page.goto("/2001");
    await expect(page.locator("[data-visitors]")).toContainText("Besuche");
    await page.reload();
    const stored = await page.evaluate(() => Object.keys(localStorage));
    expect(stored).not.toContain("ew-visits");
    await expect(page.locator("[data-visitors-sr]")).toHaveText("4181 Besuche");
  });
});
