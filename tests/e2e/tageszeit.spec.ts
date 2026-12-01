import { expect, test, type Locator, type Page } from "@playwright/test";

import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

import { axe } from "../support/axe";
import { showLoadPlaceholder } from "../support/menu-load";

// The time of day switch "Tageszeit: Köln · Hell · Dunkel" (src/lib/time/phase-mode.ts):
// in the menu bar's clock popover on the desktop, in the sheet behind the hero's clock
// chip on the phone. Only for this visit: nothing is stored, a reload is "Köln" again.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

/** 22:30 in Cologne: night by the clock, so "Hell" visibly changes something. */
async function atNight(page: Page) {
  await page.clock.setFixedTime(new Date("2026-11-28T22:30:00+01:00"));
}

/** Opens the popover (desktop) or the sheet (mobile) and returns it. */
async function openTime(page: Page): Promise<Locator> {
  if (isDesktop()) {
    await page
      .locator('[data-shell="desktop"]')
      .getByRole("button", { name: /Uhrzeit in Köln/ })
      .click();
    return page.getByRole("dialog", { name: /^Köln, / });
  }
  const chip = page.getByRole("button", {
    name: /^Köln \d\d:\d\d\s*, Tageszeit: \w+$/,
  });
  await chip.tap();
  return page.getByRole("dialog", { name: "Tageszeit" });
}

function mode(panel: Locator, name: "Köln" | "Hell" | "Dunkel") {
  return panel
    .getByRole("radiogroup", { name: "Tageszeit" })
    .getByRole("radio", { name });
}

async function choose(page: Page, panel: Locator, name: "Hell" | "Dunkel") {
  if (isDesktop()) await mode(panel, name).click();
  else await mode(panel, name).tap();
}

async function expectNothingStored(page: Page) {
  expect(
    await page.evaluate(() => ({
      local: localStorage.length,
      session: sessionStorage.length,
      cookie: document.cookie,
    })),
  ).toEqual({ local: 0, session: 0, cookie: "" });
}

const html = (page: Page) => page.locator("html");

/** Resolves once every transition and finite animation (sheet, wallpaper) has ended. */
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

const PHASES = ["dawn", "day", "dusk", "night"] as const satisfies Phase[];

/** A ?zeit= value that lies in the given day phase in Cologne today. */
function zeitIn(phase: Phase): string {
  const sun = cologneClock.sunTimes(cologneClock.cologneDay(new Date()));
  const min = {
    dawn: sun.rise + 10,
    day: 12 * 60,
    dusk: sun.set,
    night: 23 * 60,
  }[phase];
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

test.describe("time of day switch", { tag: "@mobile" }, () => {
  test("Hell and Dunkel force the phase, a reload is Köln again", async ({
    page,
  }) => {
    await atNight(page);
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-phase", "night");

    const panel = await openTime(page);
    await expect(panel).toBeVisible();
    await expect(mode(panel, "Köln")).toBeChecked();

    await choose(page, panel, "Hell");
    await expect(mode(panel, "Hell")).toBeChecked();
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    await expect(panel.locator('p[role="status"]')).toHaveText(
      "Tageszeit hell, Tag erzwungen",
    );
    // The clock still shows the real time; only the look is forced.
    await expect(
      isDesktop()
        ? page.locator('[data-shell="desktop"]').getByTestId("clock")
        : page.getByTestId("here-clock"),
    ).toHaveText("22:30");

    await choose(page, panel, "Dunkel");
    await expect(html(page)).toHaveAttribute("data-phase", "night");
    await choose(page, panel, "Hell");
    await expectNothingStored(page);

    await page.reload();
    await expect(html(page)).toHaveAttribute("data-phase", "night");
    const again = await openTime(page);
    await expect(mode(again, "Köln")).toBeChecked();
    await expectNothingStored(page);
  });

  test("the switch is a radio group the keyboard can move", async ({
    page,
  }) => {
    test.skip(!isDesktop(), "keyboard on the desktop");
    await atNight(page);
    await page.goto("/");
    const panel = await openTime(page);
    await mode(panel, "Köln").focus();
    await page.keyboard.press("ArrowRight");
    await expect(mode(panel, "Hell")).toBeChecked();
    await expect(mode(panel, "Hell")).toBeFocused();
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    await page.keyboard.press("ArrowRight");
    await expect(html(page)).toHaveAttribute("data-phase", "night");
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("the slider says the time, not the minute of the day", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-11-28T15:45:00+01:00"));
    await page.goto("/");
    const slider = (await openTime(page)).getByRole("slider", {
      name: "Uhrzeit vorspulen",
    });
    // Chrome DevTools lists the raw value (945) as "valuetext"; what a screen
    // reader announces is aria-valuetext, sent to the platform separately.
    await expect(slider).toHaveAttribute("aria-valuetext", "15:45");
    if (isDesktop()) {
      await slider.focus();
      await page.keyboard.press("ArrowRight");
      await expect(slider).toHaveAttribute("aria-valuetext", "15:50");
    }
  });

  test("the choice survives client navigation", async ({ page }) => {
    test.skip(!isDesktop(), "the footer link on the desktop");
    await atNight(page);
    await page.goto("/");
    const panel = await openTime(page);
    await choose(page, panel, "Hell");
    await page.keyboard.press("Escape");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Impressum" })
      .click();
    await expect(page).toHaveURL(/\/impressum$/);
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(html(page)).toHaveAttribute("data-phase", "day");
  });

  test("scrubbing hands a forced phase back to Köln", async ({ page }) => {
    await atNight(page);
    await page.goto("/");
    const panel = await openTime(page);
    await choose(page, panel, "Hell");
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    await panel.getByRole("slider", { name: /Uhrzeit vorspulen/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(mode(panel, "Köln")).toBeChecked();
    await expect(html(page)).toHaveAttribute("data-phase", "night");
    await expect(panel.locator('p[role="status"]')).toHaveText(
      "Tageszeit folgt Köln",
    );
  });

  test("?zeit beats the switch until Echte Zeit", async ({ page }) => {
    await atNight(page);
    await page.goto("/?zeit=12:00");
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    const panel = await openTime(page);
    const group = panel.getByRole("radiogroup", { name: "Tageszeit" });
    await expect(mode(panel, "Dunkel")).toBeDisabled();
    await expect(group).toHaveAccessibleDescription(
      /Adresse legt die Uhrzeit fest/,
    );

    await panel.getByRole("button", { name: "Echte Zeit" }).click();
    await expect(html(page)).toHaveAttribute("data-phase", "night");
    await expect(mode(panel, "Hell")).toBeEnabled();
    await choose(page, panel, "Hell");
    await expect(html(page)).toHaveAttribute("data-phase", "day");
  });
});

test.describe("time of day sheet", { tag: "@mobile" }, () => {
  test.beforeEach(() => {
    test.skip(isDesktop(), "mobile shell only");
  });

  test("the clock chip opens a sheet, Back closes it", async ({ page }) => {
    await atNight(page);
    await page.goto("/");
    const chip = page.getByRole("button", {
      name: /^Köln \d\d:\d\d\s*, Tageszeit: \w+$/,
    });
    // A 44 px hit area, the cat right beside it and untouched by it.
    const chipBox = (await chip.boundingBox())!;
    const hit = await chip.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const a = getComputedStyle(el, "::after");
      return r.height - parseFloat(a.top) - parseFloat(a.bottom);
    });
    expect(hit).toBeGreaterThanOrEqual(44);
    const cat = (await page
      .locator('[data-win="welcome"]')
      .getByTestId("cat")
      .boundingBox())!;
    expect(cat.x).toBeGreaterThanOrEqual(chipBox.x + chipBox.width);
    const catTarget = await page.evaluate(
      ([x, y]) =>
        document
          .elementFromPoint(x!, y!)
          ?.closest("[data-testid]")
          ?.getAttribute("data-testid"),
      [cat.x + cat.width / 2, cat.y + cat.height / 2],
    );
    expect(catTarget).toBe("cat");

    const entries = await page.evaluate(() => history.length);
    const sheet = await openTime(page);
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("aria-modal", "true");
    await expect(page.locator("#main")).toHaveJSProperty("inert", true);
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);
    await expect(sheet).toContainText(/Aufgang \d\d:\d\d/);
    await expect(sheet).toContainText(/Untergang \d\d:\d\d/);
    await expect(
      sheet.getByRole("slider", { name: /Uhrzeit vorspulen/ }),
    ).toBeVisible();
    await expect
      .poll(async () => {
        const b = (await sheet.boundingBox())!;
        return Math.round(b.y + b.height);
      })
      .toBe(page.viewportSize()!.height);

    await choose(page, sheet, "Hell");
    await expect(html(page)).toHaveAttribute("data-phase", "day");

    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("#main")).toHaveJSProperty("inert", false);
    await expect(chip).toBeFocused();
    // Closing keeps the choice.
    await expect(html(page)).toHaveAttribute("data-phase", "day");
    await expectNothingStored(page);
  });

  test("the X and Escape close it through history", async ({ page }) => {
    await page.goto("/?zeit=12:00");
    let sheet = await openTime(page);
    await sheet.getByRole("button", { name: "Tageszeit schließen" }).tap();
    await expect(sheet).toHaveCount(0);
    expect(await page.evaluate(() => history.state?.__ywLayer)).toBeUndefined();

    sheet = await openTime(page);
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    expect(await page.evaluate(() => history.state?.__ywLayer)).toBeUndefined();
  });
});

test.describe("contrast of the forced phases", { tag: "@mobile" }, () => {
  for (const name of ["Hell", "Dunkel"] as const) {
    test(`AA with ${name} and the controls open`, async ({ page }) => {
      await atNight(page);
      await page.goto("/");
      const panel = await openTime(page);
      await choose(page, panel, name);
      await expect(html(page)).toHaveAttribute(
        "data-phase",
        name === "Hell" ? "day" : "night",
      );
      // Let the sheet finish rising and the wallpaper finish its 2.4 s phase change:
      // mid-way axe reads the day ink against a still purple night blob.
      await transitionsDone(page);
      // The whole page with the popover or sheet open, wallpaper headings included.
      const result = await axe(page).withRules(["color-contrast"]).analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
      );
      expect(found).toEqual([]);
    });
  }
});

// The window count beside "Arbeit" and "Dateien" sits on the bare wallpaper. axe cannot
// see that: it estimates the background behind it as the wallpaper's base colour (or gives
// up because the blobs overlap it), so it passed the count even at 2.9:1 over the orange
// blob. Pixel measurements are in the commit that gave the count its backing.
test.describe("contrast on the desktop", { tag: "@mobile" }, () => {
  for (const phase of PHASES) {
    // Also the start page's smoke test in Firefox and WebKit for every phase.
    test(
      `AA on the whole page in the ${phase} phase`,
      {
        tag: "@browsers",
      },
      async ({ page }) => {
        test.skip(!isDesktop(), "the phone checks every phase in mobile-glass");
        await page.goto(`/?zeit=${zeitIn(phase)}`);
        await expect(html(page)).toHaveAttribute("data-phase", phase);
        await transitionsDone(page);
        // Every rule, not only contrast: the menu bar is only checked here.
        const result = await axe(page).analyze();
        const found = result.violations.flatMap((v) =>
          v.nodes.map(
            (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
          ),
        );
        expect(found).toEqual([]);
      },
    );

    // HOME-155: the front window's title bar is a shade stronger; the page scan above
    // has every bar in the paler, inactive look.
    test(`AA on the front window's title bar in the ${phase} phase`, async ({
      page,
    }) => {
      test.skip(!isDesktop(), "front windows are desktop only");
      await page.goto(`/?zeit=${zeitIn(phase)}`);
      await expect(html(page)).toHaveAttribute("data-phase", phase);
      await page.locator('[data-win="monitor"] .win-title').click();
      await expect(page.locator('[data-win="monitor"]')).toHaveClass(
        /\bis-front\b/,
      );
      await transitionsDone(page);
      const result = await axe(page)
        .include('[data-win="monitor"] > .win-bar')
        .withRules(["color-contrast"])
        .analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
      );
      expect(found).toEqual([]);
    });

    // "Last --" while the training load streams in: at half opacity it fell to 3.2:1.
    test(`AA on the training load placeholder in the ${phase} phase`, async ({
      page,
    }) => {
      test.skip(!isDesktop(), "the menu bar is desktop only");
      const url = `/?zeit=${zeitIn(phase)}`;
      await page.goto(url);
      await expect(html(page)).toHaveAttribute("data-phase", phase);
      await transitionsDone(page);
      await showLoadPlaceholder(page, url);
      await expect(page.locator(".menubar .mb-load-txt")).toHaveText("Last --");
      const result = await axe(page)
        .include(".menubar")
        .withRules(["color-contrast"])
        .analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
      );
      expect(found).toEqual([]);
    });
  }
});

test.describe("less transparency", { tag: "@mobile" }, () => {
  /** Alpha of a computed colour: lab(... / 0.86), rgba(..., 0.86) or opaque. */
  const alphaOf = (color: string) => {
    const slash = color.match(/\/\s*([\d.]+)\s*\)$/);
    if (slash) return Number(slash[1]);
    const rgba = color.match(/^rgba\(.*,\s*([\d.]+)\)$/);
    return rgba ? Number(rgba[1]) : 1;
  };
  const background = (panel: Locator) =>
    panel.evaluate((el) => getComputedStyle(el).backgroundColor);

  for (const phase of PHASES) {
    test(`opaque popover and sheets in the ${phase} phase`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== "chromium", "media emulation through CDP");
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
      });
      await page.goto(`/?zeit=${zeitIn(phase)}`);
      await expect(html(page)).toHaveAttribute("data-phase", phase);

      const panel = await openTime(page);
      await expect(panel).toBeVisible();
      expect(alphaOf(await background(panel))).toBe(1);
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();

      if (!isDesktop()) {
        await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
        const wohin = page.getByRole("dialog", { name: "Wohin?" });
        await expect(wohin).toBeVisible();
        // The dialog is a full-screen layer; its glass is the panel inside.
        expect(alphaOf(await background(wohin.locator(".wohin-panel")))).toBe(
          1,
        );
      }
    });
  }
});
