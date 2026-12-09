import { expect, test, type Locator, type Page } from "@playwright/test";

import { axe } from "../support/axe";
import { showLoadPlaceholder } from "../support/menu-load";
import { PHASES, zeitIn } from "../support/phases";

// "Bedienungshilfen" (docs/adr/0008): display settings for this visit, as attributes on
// <html>. Motion, transparency and contrast start from the system's media queries.

const isDesktop = () => test.info().project.metadata.shell === "desktop";
const html = (page: Page) => page.locator("html");
const panel = (page: Page) =>
  page.getByRole("dialog", { name: "Bedienungshilfen" });
const toggle = (page: Page, name: string) =>
  panel(page).getByRole("switch", { name });
const filter = (page: Page, name: RegExp) =>
  panel(page).getByRole("radio", { name });

/** Opens the panel: system menu on the desktop, "Wohin?" on the phone. */
async function openPanel(page: Page): Promise<Locator> {
  if (isDesktop()) {
    const menu = page.locator('[data-shell="desktop"] .mb-logo');
    await menu.click();
    await page.getByRole("menuitem", { name: "Bedienungshilfen" }).click();
    await expect(panel(page)).toBeVisible();
    return menu;
  }
  const pill = page.getByRole("button", { name: /^ywOS, Wohin\?/ });
  await pill.tap();
  await page
    .getByRole("dialog", { name: "Wohin?" })
    .getByRole("button", { name: "Bedienungshilfen" })
    .tap();
  await expect(panel(page)).toBeVisible();
  return pill;
}

/** Closes it with its own button: WebKit does not focus a tapped radio, so no Escape. */
async function closePanel(page: Page) {
  await panel(page)
    .getByRole("button", { name: "Bedienungshilfen schließen" })
    .click();
  await expect(panel(page)).toHaveCount(0);
}

/** Resolves once every transition and finite animation has ended. */
async function transitionsDone(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !== Infinity &&
            (a instanceof CSSTransition || a instanceof CSSAnimation),
        )
        .map((a) => a.finished),
    ),
  );
}

async function contrastViolations(page: Page) {
  const result = await axe(page).withRules(["color-contrast"]).analyze();
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
  );
}

/** Media emulation through CDP: Playwright has no option for reduced transparency. */
async function emulate(
  page: Page,
  features: { name: string; value: string }[],
) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features });
}

test.describe("Bedienungshilfen", { tag: "@mobile" }, () => {
  test("opens from the system menu or Wohin, Escape gives focus back", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    const opener = await openPanel(page);
    await expect(
      panel(page).getByRole("heading", { name: "Bedienungshilfen" }),
    ).toBeFocused();
    // Four for the display, one for the system sounds.
    await expect(panel(page).getByRole("switch")).toHaveCount(5);
    await expect(panel(page).getByRole("radio")).toHaveCount(5);
    await expect(filter(page, /^Aus/)).toBeChecked();

    // Keyboard only: from the title, Tab reaches the first switch, Space flips it.
    await page.keyboard.press("Tab");
    await expect(toggle(page, "Bewegung reduzieren")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(html(page)).toHaveAttribute("data-motion", "reduce");

    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    if (isDesktop()) await expect(opener).toBeFocused();
  });

  test("starts from the system settings before the first paint", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "media emulation through CDP");
    await emulate(page, [
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-reduced-transparency", value: "no-preference" },
      { name: "prefers-contrast", value: "more" },
    ]);
    // What the attributes are when the parser reaches <body>, before any React code.
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.readyState !== "interactive") return;
        (window as unknown as { early: object }).early = {
          ...document.documentElement.dataset,
        };
      });
    });
    await page.goto("/?zeit=12:00");
    expect(
      await page.evaluate(() => (window as unknown as { early: object }).early),
    ).toMatchObject({
      motion: "reduce",
      transparency: "full",
      contrast: "more",
    });

    await openPanel(page);
    await expect(toggle(page, "Bewegung reduzieren")).toBeChecked();
    await expect(toggle(page, "Transparenz reduzieren")).not.toBeChecked();
    await expect(toggle(page, "Kontrast erhöhen")).toBeChecked();
    await expect(toggle(page, "Größere Schrift")).not.toBeChecked();
    await expect(
      panel(page).getByRole("button", { name: "Zurücksetzen" }),
    ).toBeDisabled();
  });

  test("every switch changes the page, both ways, and follows the system until set", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "media emulation through CDP");
    await emulate(page, [
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-reduced-transparency", value: "no-preference" },
      { name: "prefers-contrast", value: "no-preference" },
    ]);
    await page.goto("/?zeit=12:00");
    const root = (prop: string) =>
      page.evaluate(
        (p) => getComputedStyle(document.documentElement)[p as "fontSize"],
        prop,
      );
    const glass = () =>
      page
        .locator(".menubar, .pill")
        .first()
        .evaluate((el) => getComputedStyle(el).backdropFilter);

    expect(await root("scrollBehavior")).toBe("auto");
    expect(await glass()).not.toBe("none");
    await openPanel(page);

    // Motion: the system says reduce, the visitor turns it off again.
    await toggle(page, "Bewegung reduzieren").click();
    await expect(html(page)).toHaveAttribute("data-motion", "full");
    expect(await root("scrollBehavior")).toBe("smooth");

    await toggle(page, "Transparenz reduzieren").click();
    await expect(html(page)).toHaveAttribute("data-transparency", "reduce");
    expect(await glass()).toBe("none");

    const ink2 = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--ink-2"),
      );
    const before = await ink2();
    await toggle(page, "Kontrast erhöhen").click();
    await expect(html(page)).toHaveAttribute("data-contrast", "more");
    expect(await ink2()).not.toBe(before);

    expect(await root("fontSize")).toBe("16px");
    await toggle(page, "Größere Schrift").click();
    await expect(html(page)).toHaveAttribute("data-text", "large");
    expect(await root("fontSize")).toBe("18px");

    // The visitor's motion choice stands; contrast, now set too, as well.
    await emulate(page, [
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-reduced-transparency", value: "no-preference" },
      { name: "prefers-contrast", value: "no-preference" },
    ]);
    await expect(html(page)).toHaveAttribute("data-motion", "full");
    await expect(html(page)).toHaveAttribute("data-contrast", "more");

    await panel(page).getByRole("button", { name: "Zurücksetzen" }).click();
    await expect(html(page)).toHaveAttribute("data-motion", "reduce");
    await expect(html(page)).toHaveAttribute("data-transparency", "full");
    await expect(html(page)).toHaveAttribute("data-contrast", "normal");
    await expect(html(page)).not.toHaveAttribute("data-text", /./);
    await expect(toggle(page, "Bewegung reduzieren")).toBeChecked();

    // Untouched settings follow a change of the system while the page is open.
    await emulate(page, [{ name: "prefers-contrast", value: "more" }]);
    await expect(html(page)).toHaveAttribute("data-contrast", "more");
    await expect(toggle(page, "Kontrast erhöhen")).toBeChecked();
  });

  test("colour filters cover the whole page and keep fixed elements in place", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await openPanel(page);
    const rootFilter = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).filter);
    for (const [name, value] of [
      [/^Protanopie/, 'url("#a11y-protanopia")'],
      [/^Deuteranopie/, 'url("#a11y-deuteranopia")'],
      [/^Tritanopie/, 'url("#a11y-tritanopia")'],
      [/^Graustufen/, "grayscale(1)"],
    ] as const) {
      await filter(page, name).check();
      expect(await rootFilter()).toBe(value);
    }
    await expect(page.locator("#a11y-deuteranopia feColorMatrix")).toHaveCount(
      1,
    );
    await closePanel(page);

    // The filter sits on the root element: fixed chrome stays fixed while scrolling.
    const chrome = page.locator(isDesktop() ? ".menubar" : ".pill-nav").first();
    const top = () => chrome.evaluate((el) => el.getBoundingClientRect().top);
    const at = await top();
    await page.evaluate(() =>
      window.scrollTo({ top: 1200, behavior: "instant" }),
    );
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
    expect(Math.round(await top())).toBe(Math.round(at));
  });

  test("lasts for the visit, a reload starts from the system, nothing is stored", async ({
    page,
  }) => {
    await page.goto("/?zeit=12:00");
    await openPanel(page);
    await toggle(page, "Größere Schrift").click();
    await filter(page, /^Graustufen/).check();
    await closePanel(page);

    // A client-side navigation keeps the settings: the root layout stays.
    await page.locator('#arbeit a[href^="/projekte/"]').first().click();
    await expect(page).toHaveURL(/\/projekte\//);
    await expect(html(page)).toHaveAttribute("data-filter", "grayscale");
    await expect(html(page)).toHaveAttribute("data-text", "large");

    expect(
      await page.evaluate(() => ({
        local: localStorage.length,
        session: sessionStorage.length,
        cookie: document.cookie,
      })),
    ).toEqual({ local: 0, session: 0, cookie: "" });

    await page.reload();
    await expect(html(page)).not.toHaveAttribute("data-filter", /./);
    await expect(html(page)).not.toHaveAttribute("data-text", /./);
  });

  test("system sounds start off and load only once switched on", async ({
    page,
  }) => {
    const loaded: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/sounds/")) loaded.push(new URL(r.url()).pathname);
    });
    await page.goto("/?zeit=12:00");
    await openPanel(page);
    const sound = toggle(page, "Systemklänge");
    await expect(sound).not.toBeChecked();
    expect(loaded).toEqual([]);
    await sound.click();
    await expect(sound).toBeChecked();
    await expect
      .poll(() => [...new Set(loaded)].sort())
      .toEqual([
        "/sounds/fenster.mp3",
        "/sounds/katze.mp3",
        "/sounds/papierkorb.mp3",
        "/sounds/start.mp3",
      ]);
    await sound.click();
    await expect(sound).not.toBeChecked();
  });

  test("Back closes it on the phone", async ({ page }) => {
    test.skip(isDesktop(), "history layers are mobile only");
    await page.goto("/?zeit=12:00");
    await openPanel(page);
    await page.goBack();
    await expect(panel(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/\?zeit=12:00$/);
  });

  for (const zeit of ["12:00", "22:30"]) {
    test(`the panel passes axe at ${zeit}`, async ({ page }) => {
      await page.goto(`/?zeit=${zeit}`);
      await openPanel(page);
      await transitionsDone(page);
      const result = await axe(page).include(".fwin-a11y").analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map(
          (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
        ),
      );
      expect(found).toEqual([]);
    });
  }

  // More contrast and larger text must hold up on the whole page in every phase.
  for (const phase of PHASES) {
    test(`more contrast and larger text keep AA in the ${phase} phase`, async ({
      page,
    }) => {
      await page.goto(`/?zeit=${zeitIn(phase)}`);
      await expect(html(page)).toHaveAttribute("data-phase", phase);
      await openPanel(page);
      await toggle(page, "Kontrast erhöhen").click();
      await toggle(page, "Größere Schrift").click();
      await transitionsDone(page);
      expect(await contrastViolations(page)).toEqual([]);
      if (isDesktop()) {
        // The training load's placeholder ("Last --") as well.
        await showLoadPlaceholder(page, `/?zeit=${zeitIn(phase)}`);
        expect(await contrastViolations(page)).toEqual([]);
      }
      // Nothing spills sideways at the larger size.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  }
});
