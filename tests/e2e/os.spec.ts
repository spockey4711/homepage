import { expect, test, type Locator, type Page } from "@playwright/test";

import { trashItems } from "@/content/profile";

import {
  findForbiddenTerms,
  findPrivateProjects,
} from "../support/forbidden-terms";

// Core flows of the OS. Runs against the production build (playwright.config.ts).

// The desktop projects at 1440 x 900: Chromium, and Firefox and WebKit for @browsers.
const desktopOnly = () =>
  test.skip(
    !/^desktop(-|$)/.test(test.info().project.name),
    "desktop shell only",
  );
const isDesktop = () => test.info().project.metadata.shell === "desktop";

/** The visible copy of the chrome (each shell renders its own, CSS hides the other). */
function shell(page: Page): Locator {
  return page.locator(
    `[data-shell="${String(test.info().project.metadata.shell)}"]`,
  );
}

function dockLink(page: Page, group: string): Locator {
  return shell(page).locator(`.dock a[data-group="${group}"]`);
}

async function dragBy(page: Page, bar: Locator, dx: number, dy: number) {
  const box = (await bar.boundingBox())!;
  const x = box.x + box.width - 60;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

/** Opens a program: desktop icon on the desktop, "Wohin?" on mobile. */
async function openProgram(page: Page, icon: RegExp | string, row: string) {
  if (isDesktop()) {
    const btn = page.getByRole("button", { name: icon });
    await btn.click();
    return btn;
  }
  const pill = page.getByRole("button", { name: /^ywOS, Wohin\?/ });
  await pill.click();
  await page
    .getByRole("dialog", { name: "Wohin?" })
    .getByRole("button", { name: row })
    .click();
  return pill;
}

async function frontWindow(page: Page) {
  return page.evaluate(
    () =>
      document.querySelector(".win.is-front")?.getAttribute("data-win") ?? null,
  );
}

async function inViewport(loc: Locator, page: Page) {
  const box = (await loc.boundingBox())!;
  const vh = page.viewportSize()!.height;
  return box.y >= 0 && box.y < vh;
}

test.describe("loading", { tag: "@browsers" }, () => {
  test("renders the OS with name, clock and no console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/ywOS 1\.0/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Yannik Wünker" }),
    ).toBeVisible();
    if (isDesktop()) {
      await expect(shell(page).locator(".mb-name")).toHaveText("ywOS");
      await expect(shell(page).getByTestId("clock")).toHaveText(/^\d\d:\d\d$/);
      // Mobile shows the monitor as one line in "Über mich" (mobile-about.spec.ts).
      await expect(
        page
          .locator('[data-win="monitor"]')
          .getByText("Beispieldaten, später Strava"),
      ).toBeVisible();
    } else {
      await expect(page.getByTestId("here-clock")).toHaveText(/^\d\d:\d\d$/);
    }
    await expect(page.locator("footer")).toContainText("ywOS 1.0");
    expect(errors).toEqual([]);
  });

  // Chromium warns about a preload the page has not used 3 s after the load event
  // (HOME-69): an image preloaded for the other shell's first viewport, or the CSS of
  // a route the router prefetched. So this waits past that window and fails on
  // warnings, too.
  test("loads without console warnings, also after the load event", async ({
    page,
  }) => {
    const messages: string[] = [];
    page.on("console", (m) => {
      // Firefox reports a preload whose media query does not match as ignored: the
      // first project shot is preloaded for the mobile shell only (ProjectShot).
      if (/Preload of .* non-matching .media. attribute/.test(m.text())) return;
      if (m.type() === "error" || m.type() === "warning") {
        messages.push(`${m.type()}: ${m.text()}`);
      }
    });
    page.on("pageerror", (e) => messages.push(e.message));
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(3_500);
    expect(messages).toEqual([]);
  });

  test("time override sets the day phase before paint", async ({ page }) => {
    await page.goto("/?zeit=22:30");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
    await expect(
      isDesktop()
        ? shell(page).getByTestId("clock")
        : page.getByTestId("here-clock"),
    ).toHaveText("22:30");
    await page.goto("/?zeit=12:00");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "day");
  });

  test("the load graph draws one point per day and stands still", async ({
    page,
  }) => {
    // Mobile shows the monitor in "Über mich" (task 11).
    desktopOnly();
    await page.clock.install();
    await page.goto("/");
    // The streamed readout, not the placeholder (docs/adr/0006).
    const line = page.locator(
      '[data-win="monitor"] .mon-readout:not(.mon-wait) .graph-line',
    );
    await expect(line).toBeVisible();
    const d = await line.getAttribute("d");
    expect(d?.match(/[ML]/g)).toHaveLength(14);
    // A random walk ticked every 1.8 s; measured days do not move.
    await page.clock.runFor(20_000);
    await expect(line).toHaveAttribute("d", d!);
  });
});

test.describe("dock", { tag: "@browsers" }, () => {
  test("shows how many windows a group has", async ({ page }) => {
    desktopOnly();
    await page.goto("/");
    await expect(shell(page).getByTestId("dock-count-arbeit")).toContainText(
      "5",
    );
    await expect(dockLink(page, "arbeit")).toHaveAccessibleName(
      "Arbeit, 5 Fenster",
    );
  });

  test("raises and scrolls to the current position of a dragged window, then cycles", async ({
    page,
  }) => {
    desktopOnly();
    // Reduced motion: the jumps are instant. WebKit under parallel load
    // sometimes had not finished a smooth scroll within the 5 s poll.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?zeit=12:00");
    const hockey = page.locator('[data-win="hockey-videoanalyse"]');
    await hockey.scrollIntoViewIfNeeded();
    // Room above the title bar: the drag stays inside the viewport. Firefox in
    // Playwright reports a move above it as (0, -85) without a pressed button.
    await page.evaluate(() =>
      window.scrollBy({ top: -300, behavior: "instant" }),
    );
    await dragBy(page, hockey.locator(".win-bar"), 420, -260);
    const dragged = await hockey.evaluate((el) =>
      el.style.getPropertyValue("--dx"),
    );
    expect(parseFloat(dragged)).toBeGreaterThan(300);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .locator('[data-win="welcome"]')
      .click({ position: { x: 40, y: 120 } });

    // First click: the last active work window (the dragged one), at its new place.
    await dockLink(page, "arbeit").click();
    await expect.poll(() => frontWindow(page)).toBe("hockey-videoanalyse");
    await expect.poll(() => inViewport(hockey, page)).toBe(true);

    // Further clicks cycle through the work windows in order.
    await dockLink(page, "arbeit").click();
    await expect.poll(() => frontWindow(page)).toBe("micro-pad");
    await dockLink(page, "arbeit").click();
    await expect.poll(() => frontWindow(page)).toBe("iw-patentdaten");
    await dockLink(page, "arbeit").click();
    await expect.poll(() => frontWindow(page)).toBe("fuelivo");
    await dockLink(page, "arbeit").click();
    await expect.poll(() => frontWindow(page)).toBe("devblueprint");
  });

  for (const [group, next] of [
    ["start", "welcome"],
    ["arbeit", "devblueprint"],
  ] as const) {
    test(`a further click on ${group} scrolls the next window's row right below the menu bar`, async ({
      page,
    }) => {
      desktopOnly();
      // Reduced motion: the jump is instant, so the position is final right away.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/?zeit=12:00");
      // Clicks before hydration would only follow the plain link.
      await expect
        .poll(() =>
          dockLink(page, group).evaluate((el) =>
            Object.keys(el).some((k) => k.startsWith("__reactProps")),
          ),
        )
        .toBe(true);
      await dockLink(page, group).click();
      const first = await frontWindow(page);
      await dockLink(page, group).click();
      await expect.poll(() => frontWindow(page)).toBe(next);
      expect(next).not.toBe(first);
      // The two windows share a row; its top edge sits just below the menu bar.
      const bar = (await shell(page).locator(".menubar").boundingBox())!;
      const top = async (id: string | null) =>
        (await page.locator(`[data-win="${id}"]`).boundingBox())!.y;
      await expect
        .poll(async () =>
          Math.round(
            Math.min(await top(next), await top(first)) - (bar.y + bar.height),
          ),
        )
        .toBe(16);
    });
  }

  test("the front window has the stronger title bar, by click, dock and keyboard", async ({
    page,
  }) => {
    // HOME-155: like active and inactive windows on macOS.
    desktopOnly();
    await page.goto("/?zeit=12:00");
    const look = (id: string) =>
      page.locator(`[data-win="${id}"] > .win-bar`).evaluate((bar) => ({
        bar: getComputedStyle(bar).backgroundColor,
        title: getComputedStyle(bar.querySelector(".win-title")!).color,
      }));
    const transparent = /^rgba\(0, 0, 0, 0\)$/;
    const expectFront = async (front: string, back: string) => {
      await expect.poll(() => frontWindow(page)).toBe(front);
      // Past the bar's colour transition.
      await expect
        .poll(async () => (await look(front)).bar)
        .not.toMatch(transparent);
      await expect
        .poll(async () => (await look(back)).bar)
        .toMatch(transparent);
      const [a, b] = [await look(front), await look(back)];
      expect(a.title, "a paler title on the window behind").not.toBe(b.title);
    };

    await page.locator('[data-win="welcome"] .win-title').click();
    await expectFront("welcome", "monitor");

    await page.locator('[data-win="monitor"] .win-title').click();
    await expectFront("monitor", "welcome");

    await dockLink(page, "kontakt").click();
    await expectFront("contact", "monitor");

    // Focus moving into a window by keyboard brings it to the front too.
    await page.locator('[data-win="welcome"] .shade').focus();
    await expectFront("welcome", "contact");
  });

  test("stays above every window, even a dragged one", async ({ page }) => {
    desktopOnly();
    await page.goto("/");
    const dock = shell(page).locator(".dock");
    const box = (await dock.boundingBox())!;
    const monitorBar = page.locator('[data-win="monitor"] .win-bar');
    const bar = (await monitorBar.boundingBox())!;
    await dragBy(
      page,
      monitorBar,
      box.x + box.width / 2 - (bar.x + bar.width - 60),
      box.y - bar.y - 20,
    );
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.closest(".dock") !== null,
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    expect(hit).toBe(true);
  });

  test("system menu arranges windows back and shows the system info", async ({
    page,
  }) => {
    desktopOnly();
    await page.goto("/");
    const monitor = page.locator('[data-win="monitor"]');
    await dragBy(page, monitor.locator(".win-bar"), -200, 150);
    expect(
      parseFloat(
        await monitor.evaluate((el) => el.style.getPropertyValue("--dx")),
      ),
    ).toBeLessThan(-100);

    await shell(page).getByRole("button", { name: "ywOS Systemmenü" }).click();
    await shell(page)
      .getByRole("menuitem", { name: "Fenster anordnen" })
      .click();
    await expect
      .poll(() => monitor.evaluate((el) => el.style.getPropertyValue("--dx")))
      .toBe("0px");

    await shell(page).getByRole("button", { name: "ywOS Systemmenü" }).click();
    await shell(page)
      .getByRole("menuitem", { name: "Über dieses System" })
      .click();
    const about = page.getByRole("dialog", { name: "Über dieses System" });
    await expect(about).toContainText("Wünkernel 1.0");
    await expect(about).toContainText("personal runtime of Yannik Wünker");
  });
});

test.describe("menu bar", { tag: "@layout" }, () => {
  test("nothing in it moves when a popover opens or closes", async ({
    page,
  }) => {
    test.skip(!isDesktop(), "desktop shell only");
    const bar = shell(page).locator(".menubar");
    const items = [
      ".mb-logo",
      ".mb-space",
      ".mb-load",
      ".mb-clock",
      '[data-testid="clock"]',
    ];
    const boxes = () =>
      bar.evaluate(
        (el, sels) =>
          sels.map((s) => {
            const r = el.querySelector(s)!.getBoundingClientRect();
            return { s, x: r.x, y: r.y, w: r.width, h: r.height };
          }),
        items,
      );

    for (const zeit of ["12:00", "22:30"]) {
      await page.goto(`/?zeit=${zeit}`);
      // The load streams in; measure the final button, not its placeholder.
      await expect(bar.locator("button.mb-load")).toBeVisible();
      const closed = await boxes();

      for (const [name, button, popover] of [
        ["clock", bar.locator(".mb-clock"), bar.getByRole("dialog")],
        [
          "system menu",
          bar.getByRole("button", { name: "ywOS Systemmenü" }),
          bar.getByRole("menu", { name: "Systemmenü" }),
        ],
      ] as const) {
        await button.click();
        await expect(popover).toBeVisible();
        expect(await boxes(), `${zeit}, ${name} open`).toEqual(closed);
        await button.click();
        await expect(popover).toBeHidden();
        expect(await boxes(), `${zeit}, ${name} closed`).toEqual(closed);
      }
    }
  });
});

// The system menu follows the APG menu button pattern, the clock is a disclosure that
// shows a non-modal dialog. Both close on Escape and give focus back to their button.
test.describe("menu bar keyboard", { tag: "@browsers" }, () => {
  const trigger = (page: Page) =>
    shell(page).getByRole("button", { name: "ywOS Systemmenü" });
  const menu = (page: Page) =>
    shell(page).getByRole("menu", { name: "Systemmenü" });
  const item = (page: Page, name: string) =>
    menu(page).getByRole("menuitem", { name });

  test("the system menu is a menu of menu items", async ({ page }) => {
    desktopOnly();
    await page.goto("/");
    await expect(trigger(page)).toHaveAttribute("aria-haspopup", "menu");
    await trigger(page).click();
    await expect(menu(page).getByRole("menuitem")).toHaveText([
      "Über dieses System",
      "Bedienungshilfen",
      "Fenster anordnen",
      "Benutzer wechseln",
      "Impressum",
      "Datenschutz",
    ]);
    await expect(item(page, "Über dieses System")).toBeFocused();
  });

  test("arrow keys open the system menu and move through it", async ({
    page,
  }) => {
    desktopOnly();
    await page.goto("/");
    await trigger(page).focus();
    const scrolled = () => page.evaluate(() => window.scrollY);
    const before = await scrolled();

    await page.keyboard.press("ArrowDown");
    await expect(item(page, "Über dieses System")).toBeFocused();
    expect(await scrolled()).toBe(before);
    await page.keyboard.press("ArrowDown");
    await expect(item(page, "Bedienungshilfen")).toBeFocused();
    await page.keyboard.press("End");
    await expect(item(page, "Datenschutz")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item(page, "Über dieses System")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(item(page, "Datenschutz")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item(page, "Über dieses System")).toBeFocused();
    await page.keyboard.press("b");
    await expect(item(page, "Bedienungshilfen")).toBeFocused();
    await page.keyboard.press("b");
    await expect(item(page, "Benutzer wechseln")).toBeFocused();
    expect(await scrolled()).toBe(before);

    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");

    // Arrow up opens it on the last item.
    await page.keyboard.press("ArrowUp");
    await expect(item(page, "Datenschutz")).toBeFocused();
  });

  test("Escape closes the system menu from its button", async ({ page }) => {
    desktopOnly();
    await page.goto("/");
    const popup = shell(page).locator(".sysmenu");
    await trigger(page).click();
    await expect(popup).toBeVisible();
    await trigger(page).focus();
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    await expect(trigger(page)).toBeFocused();
  });

  test("Tab leaves the system menu for the next item in the bar", async ({
    page,
  }) => {
    desktopOnly();
    await page.goto("/");
    await expect(shell(page).locator("button.mb-load")).toBeVisible();
    // The menu sits right after its button: reading order follows what is seen.
    const order = await shell(page)
      .locator(".menubar")
      .evaluate((bar) =>
        [...bar.querySelectorAll(".mb-logo, .sysmenu, .mb-load, .mb-clock")]
          .map((el) => el.className.split(" ").at(-1))
          .join(" "),
      );
    expect(order).toBe("mb-logo sysmenu mb-load mb-clock");

    await trigger(page).focus();
    await page.keyboard.press("Enter");
    await expect(item(page, "Über dieses System")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(menu(page)).toBeHidden();
    await expect(
      shell(page).getByRole("button", { name: /^Last \d+/ }),
    ).toBeFocused();
  });

  test("Escape closes the clock from its button and from inside", async ({
    page,
  }) => {
    desktopOnly();
    await page.goto("/");
    const clock = shell(page).getByRole("button", { name: /Uhrzeit in Köln/ });
    const dialog = shell(page).getByRole("dialog", { name: /^Köln, / });
    await clock.click();
    await expect(dialog).toBeVisible();
    await clock.focus();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(clock).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("slider")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(clock).toBeFocused();
    await expect(clock).toHaveAttribute("aria-haspopup", "dialog");
  });
});

test.describe("case studies", { tag: "@browsers" }, () => {
  test("open as a window over the running OS and close back to it", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .locator('[data-win="fuelivo"]')
      .getByRole("link", { name: /Case Study/ })
      .click();
    await expect(page).toHaveURL(/\/projekte\/fuelivo$/);
    const win = page.getByRole("dialog", { name: "Fuelivo" });
    await expect(win).toBeVisible();
    await expect(win.getByRole("heading", { name: "Problem" })).toBeVisible();
    // The desktop is still there underneath.
    await expect(
      page.getByRole("heading", { level: 1, name: "Yannik Wünker" }),
    ).toBeAttached();
    if (isDesktop())
      await expect(shell(page).getByTestId("dock-count-arbeit")).toContainText(
        "6",
      );

    // Mobile: the back pill in place of the ywOS pill (mobile-case.spec.ts).
    await win
      .getByRole("button", {
        name: isDesktop() ? "Case Study Fuelivo schließen" : "Zurück",
      })
      .click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("dialog", { name: "Fuelivo" })).toHaveCount(0);
  });

  test("work as a server-rendered page on direct visit", async ({ page }) => {
    await page.goto("/projekte/hockey-videoanalyse");
    await expect(page).toHaveTitle(
      "Hockey-Videoanalyse, Case Study · ywOS 1.0",
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Hockey-Videoanalyse" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Problem" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Feldhockey/,
    );
  });

  test("unknown projects are a 404", async ({ page }) => {
    const res = await page.goto("/projekte/gibt-es-nicht");
    expect(res?.status()).toBe(404);
  });
});

test.describe("easter eggs", () => {
  test(
    "trash holds the old sites and refuses to be emptied",
    {
      tag: "@browsers",
    },
    async ({ page }) => {
      await page.goto("/");
      const btn = await openProgram(
        page,
        `Papierkorb, ${trashItems.length} Objekte`,
        "Papierkorb",
      );
      const trash = page.getByRole("dialog", { name: "Papierkorb" });
      await expect(trash).toContainText("portfolio-garage");
      await trash.getByRole("button", { name: "Papierkorb leeren" }).click();
      await expect(trash.getByRole("status")).toHaveText(
        "Geht nicht: portfolio-garage ist noch geöffnet.",
      );
      await page.keyboard.press("Escape");
      await expect(trash).toHaveCount(0);
      await expect(btn).toBeFocused();
    },
  );

  test("the cat says miau and jumps onto another window", async ({ page }) => {
    desktopOnly();
    await page.goto("/?zeit=12:00");
    const cat = page.getByTestId("cat");
    await expect(
      cat.locator("xpath=ancestor::*[@data-win][1]"),
    ).toHaveAttribute("data-win", "welcome");
    await expect(cat.locator(".cat-say")).toHaveText("miau");
    await cat.click();
    await expect(
      page.getByTestId("cat").locator("xpath=ancestor::*[@data-win][1]"),
    ).not.toHaveAttribute("data-win", "welcome");
  });

  test("the cat sleeps at night", async ({ page }) => {
    desktopOnly();
    await page.goto("/?zeit=22:30");
    const cat = page.getByTestId("cat");
    await expect(cat).toHaveAccessibleName("Katze. Schläft gerade.");
    await cat.click();
    await page.waitForTimeout(700);
    await expect(
      page.getByTestId("cat").locator("xpath=ancestor::*[@data-win][1]"),
    ).toHaveAttribute("data-win", "welcome");
  });

  test("the cat stays when the window it sits on closes", async ({ page }) => {
    desktopOnly();
    // No jump delay: each tap lands at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const perch = () =>
      page.getByTestId("cat").locator("xpath=ancestor::*[@data-win][1]");

    /** Taps the cat until it sits on `id`; the target is random. */
    async function jumpOnto(id: string) {
      for (let i = 0; i < 30; i++) {
        const on = await perch().getAttribute("data-win");
        if (on === id) return;
        // By keyboard: the window it should land on may cover it.
        await page.getByTestId("cat").press("Enter");
        await expect(perch()).not.toHaveAttribute("data-win", on!);
      }
      await expect(perch()).toHaveAttribute("data-win", id);
    }

    await page.goto("/?zeit=12:00");
    await expect(perch()).toHaveAttribute("data-win", "welcome");

    // An app: the trash, dragged clear of the menu bar so the cat fits on it.
    await page
      .getByRole("button", { name: /^Papierkorb/ })
      .first()
      .click();
    const trash = page.locator('[data-win="trash"]');
    await dragBy(page, trash.locator(".win-bar"), 150, 200);
    await jumpOnto("trash");
    await trash.getByRole("button", { name: "Papierkorb schließen" }).click();
    await expect(trash).toHaveCount(0);
    await expect(page.getByTestId("cat")).toBeVisible();

    // A case study, a window that is a route.
    await page
      .locator('[data-win="fuelivo"]')
      .getByRole("link", { name: /Case Study/ })
      .click();
    const caseWin = page.locator('[data-win="case-fuelivo"]');
    await expect(caseWin).toBeVisible();
    await dragBy(page, caseWin.locator(".win-bar"), 0, 150);
    await jumpOnto("case-fuelivo");
    await caseWin
      .getByRole("button", { name: "Case Study Fuelivo schließen" })
      .click();
    await expect(page).toHaveURL(/\/\?zeit=12:00$|\/$/);
    // The router keeps the closed window in the DOM, hidden (docs/adr/0006).
    await expect(caseWin).toBeHidden();
    await expect(page.getByTestId("cat")).toBeVisible();
  });

  test("the 2001 page also works on its own URL", async ({ page }) => {
    await page.goto("/2001");
    await expect(page).toHaveTitle("Yannik Wünker (Stand 2001)");
    await expect(
      page.getByRole("heading", { level: 2, name: "Verzeichnis" }),
    ).toBeVisible();
    const text = (await page.locator("body").textContent()) ?? "";
    expect(findForbiddenTerms(text)).toEqual([]);
    expect(findPrivateProjects(text)).toEqual([]);
  });
});

test.describe("legal pages", () => {
  test("impressum and datenschutz are reachable", async ({ page }) => {
    await page.goto("/impressum");
    await expect(
      page.getByRole("heading", { level: 1, name: "Impressum" }),
    ).toBeVisible();
    await page.goto("/datenschutz");
    await expect(
      page.getByRole("heading", { level: 2, name: "Cloudflare" }),
    ).toBeVisible();
  });
});

// With Cache Components the router keeps the page it left in the DOM, hidden by
// React's <Activity> (docs/adr/0006). Nothing may act on that hidden page.
test.describe("pages the router keeps hidden", () => {
  /** A case page in front, the desktop hidden behind it. */
  async function casePageOverHiddenDesktop(page: Page) {
    await page.goto("/projekte/fuelivo");
    await page
      .getByRole("link", { name: /Case Study schließen|Übersicht/ })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/#arbeit$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/projekte\/fuelivo$/);
    await expect(page.locator("main.case-page")).toBeVisible();
    await expect(page.locator("main:not(.case-page)")).toBeHidden();
  }

  test("the dock leaves a case page for the desktop", async ({ page }) => {
    desktopOnly();
    await casePageOverHiddenDesktop(page);
    await dockLink(page, "arbeit").click();
    await expect(page).toHaveURL(/\/#arbeit$/);
    await expect(page.locator("#arbeit")).toBeInViewport();
  });

  test("Last in the menu bar leads to the visible monitor", async ({
    page,
  }) => {
    desktopOnly();
    await casePageOverHiddenDesktop(page);
    await shell(page)
      .getByRole("button", { name: /^Last \d+/ })
      .click();
    await expect(page).toHaveURL(/\/#monitor$/);
    await expect(page.locator("#monitor")).toBeInViewport();
  });

  test("the skip link goes to the visible main", async ({ page }) => {
    desktopOnly();
    await casePageOverHiddenDesktop(page);
    await page.getByRole("link", { name: "Zum Inhalt springen" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("main.case-page")).toBeFocused();
  });

  test("the ywOS pill comes back after a case page", async ({ page }) => {
    test.skip(!!isDesktop(), "mobile shell only");
    await page.goto("/projekte/fuelivo");
    const pill = page.getByRole("button", { name: /^ywOS, Wohin\? Aktuell: / });
    await expect(pill).toBeHidden();
    await page.getByRole("link", { name: "Übersicht" }).click();
    await expect(page).toHaveURL(/\/#arbeit$/);
    await expect(pill).toBeVisible();
    await page.goBack();
    await expect(pill).toBeHidden();
  });
});
