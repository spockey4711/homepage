import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { getRole, roles } from "@/content/rollen";

// "Benutzer wechseln" (docs/adr/0007): a role in `?als=` arranges the desktops. Every
// role is a prerendered page behind a rewrite, so the order is in the HTML itself.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Benutzer wechseln" });

/** Opens the login screen: system menu on the desktop, "Wohin?" on the phone. */
async function openSwitch(page: Page): Promise<Locator> {
  if (isDesktop()) {
    const menu = page.locator('[data-shell="desktop"] .mb-logo');
    await menu.click();
    await page.getByRole("menuitem", { name: "Benutzer wechseln" }).click();
    return menu;
  }
  const pill = page.getByRole("button", { name: /^ywOS, Wohin\?/ });
  await pill.click();
  await page
    .getByRole("dialog", { name: "Wohin?" })
    .getByRole("button", { name: "Benutzer wechseln" })
    .click();
  return pill;
}

async function spaceOrder(page: Page) {
  return page
    .locator("#main > section.space")
    .evaluateAll((els) => els.map((el) => el.id));
}

async function projectOrder(page: Page) {
  return page
    .locator("#arbeit .win-proj")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-win")));
}

test.describe("roles in the URL", () => {
  for (const role of roles) {
    test(`?als=${role.id} arranges the desktops`, async ({ page }) => {
      await page.goto(`/?als=${role.id}&zeit=12:00`);
      await expect(page.locator("#main")).toHaveAttribute("data-als", role.id);
      expect(await spaceOrder(page)).toEqual(["start", ...role.spaces]);
      expect(await projectOrder(page)).toEqual([...role.projects]);
      for (const [i, name] of role.finderFirst.entries())
        await expect(
          page.locator("#dateien .f-group").first().locator(".f-name").nth(i),
        ).toHaveText(name);
      // The address stays as it is: the rewrite serves the role's page.
      await expect(page).toHaveURL(new RegExp(`\\?als=${role.id}&zeit=12:00$`));
    });
  }

  test("the order is in the server HTML, nothing moves on the client", async ({
    request,
  }) => {
    const html = await (await request.get("/?als=studium")).text();
    const at = (id: string) => html.indexOf(`id="${id}"`);
    expect(at("start")).toBeGreaterThan(-1);
    expect(at("start")).toBeLessThan(at("dateien"));
    expect(at("dateien")).toBeLessThan(at("arbeit"));
    expect(at("arbeit")).toBeLessThan(at("ueber"));
    expect(html).toContain('name="robots" content="noindex, follow"');
    const home = await (await request.get("/")).text();
    expect(home).not.toContain("noindex");
  });

  test("an unknown role is the plain home page", async ({ page }) => {
    await page.goto("/?als=chef");
    await expect(page.locator("#main")).toHaveAttribute(
      "data-als",
      "neugierig",
    );
    expect(await spaceOrder(page)).toEqual([
      "start",
      ...getRole("neugierig").spaces,
    ]);
  });

  test("a case study opens over the role's desktops and closes back to them", async ({
    page,
  }) => {
    await page.goto("/?als=hockey&zeit=12:00");
    await page
      .locator('[data-win="hockey-videoanalyse"]')
      .getByRole("link", { name: /Case Study/ })
      .click();
    const win = page.getByRole("dialog", { name: "Hockey-Videoanalyse" });
    await expect(win).toBeVisible();
    await win
      .getByRole("button", {
        name: isDesktop()
          ? "Case Study Hockey-Videoanalyse schließen"
          : "Zurück",
      })
      .click();
    await expect(page).toHaveURL(/\?als=hockey&zeit=12:00$/);
    await expect(page.locator("#main:visible")).toHaveAttribute(
      "data-als",
      "hockey",
    );
  });
});

test.describe("login screen", () => {
  test("is a modal dialog with the current role focused, Escape closes it", async ({
    page,
  }) => {
    await page.goto("/?als=recruiting&zeit=12:00");
    const opener = await openSwitch(page);
    const d = dialog(page);
    await expect(d).toBeVisible();
    // A modal dialog in the top layer: the page underneath is inert.
    expect(await d.evaluate((el) => el.matches(":modal"))).toBe(true);
    const current = d.locator('a[aria-current="page"]');
    await expect(current).toHaveAttribute("data-role", "recruiting");
    await expect(current).toBeFocused();
    await expect(d.getByRole("link")).toHaveCount(roles.length);

    // Tabbing never reaches the page underneath (past the end it passes the browser's
    // own controls, where the document reports <body>, then wraps into the dialog).
    for (let i = 0; i < roles.length + 3; i++) {
      await page.keyboard.press("Tab");
      expect(
        await d.evaluate(
          (el) =>
            el.contains(document.activeElement) ||
            document.activeElement === document.body,
        ),
      ).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(d).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(page).toHaveURL(/\?als=recruiting&zeit=12:00$/);
  });

  test("Abbrechen closes it", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    await openSwitch(page);
    await dialog(page).getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog(page)).toHaveCount(0);
  });

  test("a role is a link that keeps the other parameters, nothing is stored", async ({
    page,
  }) => {
    await page.goto("/?zeit=22:30");
    await openSwitch(page);
    const d = dialog(page);
    await expect(d.locator("[data-role=neugierig]")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(d.locator("[data-role=neugierig]")).toHaveAttribute(
      "href",
      "/?zeit=22%3A30",
    );
    await d.getByRole("link", { name: /^Studium/ }).click();
    await expect(page).toHaveURL(/\/\?zeit=22%3A30&als=studium$/);
    await expect(page.locator("#main")).toHaveAttribute("data-als", "studium");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
    const stored = await page.evaluate(() => ({
      cookie: document.cookie,
      local: localStorage.length,
      session: Object.keys(sessionStorage).filter((k) => /als|rolle/i.test(k)),
    }));
    expect(stored).toEqual({ cookie: "", local: 0, session: [] });
    expect(await page.context().cookies()).toEqual([]);
  });

  test("Back closes it on the phone", async ({ page }) => {
    test.skip(isDesktop(), "history layers are mobile only");
    await page.goto("/?zeit=12:00");
    await openSwitch(page);
    await expect(dialog(page)).toBeVisible();
    await page.goBack();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeHidden();
    await expect(page).toHaveURL(/\/\?zeit=12:00$/);
  });

  for (const zeit of ["12:00", "22:30"]) {
    test(`passes axe at ${zeit}`, async ({ page }) => {
      await page.goto(`/?als=hockey&zeit=${zeit}`);
      await openSwitch(page);
      await expect(dialog(page)).toHaveClass(/is-shown/);
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              (a) => a.effect?.getComputedTiming().iterations !== Infinity,
            )
            .map((a) => a.finished),
        ),
      );
      const result = await new AxeBuilder({ page }).include(".login").analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map(
          (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
        ),
      );
      expect(found).toEqual([]);
    });
  }
});
