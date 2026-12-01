import { expect, test, type Locator, type Page } from "@playwright/test";

import { dockItems } from "@/config/navigation";

// Every click on the dock, a desktop icon, a window button or a menu entry has a
// visible effect (QUALITAET.md, U1): after the click the viewport looks different. A
// different page or a new tab counts, a scroll of at least MIN_SCROLL counts, and so
// does a change of at least MIN_CHANGED of the pixels at the old scroll position
// (window, dialog, menu, moved or folded windows). Not counted: a few pixels of scroll,
// the shadow that marks the front window, animations (screenshots stop them).

test.skip(
  () => !["desktop", "mobile"].includes(test.info().project.name),
  "one project per shell",
);

const MIN_SCROLL = 40;
const MIN_CHANGED = 0.02;

const isDesktop = () => test.info().project.metadata.shell === "desktop";
const desktopOnly = () => test.skip(!isDesktop(), "desktop shell");
const mobileOnly = () => test.skip(isDesktop(), "mobile shell");
const shell = (page: Page) =>
  page.locator(`[data-shell="${String(test.info().project.metadata.shell)}"]`);

async function home(page: Page) {
  await page.goto("/?zeit=12:00");
  // Clicks before hydration would only follow the plain links.
  const first = isDesktop()
    ? shell(page).locator(".mb-logo")
    : page.locator(".pill-nav .pill");
  await expect
    .poll(() =>
      first.evaluate((el) =>
        Object.keys(el).some((k) => k.startsWith("__reactProps")),
      ),
    )
    .toBe(true);
}

/** Waits until a (smooth) scroll has come to rest. */
async function settle(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => scrollY);
      const same = y === last;
      last = y;
      return same;
    })
    .toBe(true);
  await page.waitForTimeout(300);
}

/** Share of pixels that differ clearly between two PNG screenshots. */
async function changed(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ([a, b]) => {
      const pixels = async (png: string) => {
        const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
        const bmp = await createImageBitmap(blob);
        const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext(
          "2d",
        )!;
        ctx.drawImage(bmp, 0, 0);
        return ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      };
      const [pa, pb] = await Promise.all([pixels(a!), pixels(b!)]);
      if (pa.length !== pb.length) return 1;
      let n = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const d =
          Math.abs(pa[i]! - pb[i]!) +
          Math.abs(pa[i + 1]! - pb[i + 1]!) +
          Math.abs(pa[i + 2]! - pb[i + 2]!);
        if (d > 30) n++;
      }
      return n / (pa.length / 4);
    },
    [a.toString("base64"), b.toString("base64")],
  );
}

const shot = (page: Page) =>
  page.screenshot({ animations: "disabled", scale: "css" });
const withoutHash = (url: string) => url.replace(/#.*$/, "");

/**
 * Runs `act` (the click, plus opening its menu first) and fails unless the viewport
 * shows a visible change afterwards. `scrollTo` is brought into view before, so the
 * scroll Playwright makes for the click does not count as the effect.
 */
async function expectVisibleEffect(
  page: Page,
  act: () => Promise<unknown>,
  scrollTo?: Locator,
) {
  if (scrollTo) await scrollTo.scrollIntoViewIfNeeded();
  await settle(page);
  const url = page.url();
  const y = await page.evaluate(() => scrollY);
  const before = await shot(page);

  let popup = false;
  const onPage = () => (popup = true);
  page.context().on("page", onPage);
  await act();
  await page.waitForLoadState();
  await settle(page);
  page.context().off("page", onPage);

  if (popup || withoutHash(page.url()) !== withoutHash(url)) return;
  const dy = (await page.evaluate(() => scrollY)) - y;
  if (Math.abs(dy) >= MIN_SCROLL) return;
  // A few pixels of scroll would shift every pixel: compare at the old position.
  await page.evaluate(
    (top) => window.scrollTo({ top, behavior: "instant" }),
    y,
  );
  const share = await changed(page, before, await shot(page));
  expect(
    share,
    `no visible effect: scrolled ${dy}px, ${(share * 100).toFixed(2)} % of the pixels changed`,
  ).toBeGreaterThanOrEqual(MIN_CHANGED);
}

test.describe("desktop dock", () => {
  test.beforeEach(() => desktopOnly());

  for (const item of dockItems) {
    const link = (page: Page) =>
      shell(page).locator(`.dock a[data-group="${item.group}"]`);

    test(`first click on ${item.label}`, async ({ page }) => {
      await home(page);
      await expectVisibleEffect(page, () => link(page).click());
    });

    test(`second click on ${item.label}`, async ({ page }) => {
      test.fixme(
        ["dateien", "ueber", "kontakt"].includes(item.group),
        "HOME-134: a second click on a group with one window shows nothing",
      );
      await home(page);
      await link(page).click();
      await expectVisibleEffect(page, () => link(page).click());
    });
  }
});

test.describe("desktop menu bar", () => {
  test.beforeEach(() => desktopOnly());

  const systemMenu = (page: Page) =>
    shell(page).getByRole("button", { name: "ywOS Systemmenü" });

  for (const entry of [
    "Über dieses System",
    "Bedienungshilfen",
    "Benutzer wechseln",
    "Impressum",
    "Datenschutz",
  ]) {
    test(`system menu: ${entry}`, async ({ page }) => {
      await home(page);
      await expectVisibleEffect(page, async () => {
        await systemMenu(page).click();
        await shell(page).getByRole("menuitem", { name: entry }).click();
      });
    });
  }

  test("system menu: Fenster anordnen puts a dragged window back", async ({
    page,
  }) => {
    await home(page);
    const bar = page.locator('[data-win="monitor"] .win-bar');
    const box = (await bar.boundingBox())!;
    const x = box.x + box.width - 60;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 200, y + 150, { steps: 8 });
    await page.mouse.up();
    await expectVisibleEffect(page, async () => {
      await systemMenu(page).click();
      await shell(page)
        .getByRole("menuitem", { name: "Fenster anordnen" })
        .click();
    });
  });

  test("system menu: Fenster anordnen is greyed out with nothing to arrange", async ({
    page,
  }) => {
    // HOME-135: like macOS, the entry stays in the menu, greyed out, until a window
    // has moved; a click on it then does nothing and leaves the menu open.
    await home(page);
    await systemMenu(page).click();
    const entry = shell(page).getByRole("menuitem", {
      name: "Fenster anordnen",
    });
    await expect(entry).toHaveAttribute("aria-disabled", "true");
    expect(
      Number(await entry.evaluate((el) => getComputedStyle(el).opacity)),
    ).toBeLessThan(0.6);
    // Playwright waits for an aria-disabled item to become enabled: click regardless.
    await entry.click({ force: true });
    await expect(entry).toBeVisible();

    await page.keyboard.press("Escape");
    const bar = page.locator('[data-win="monitor"] .win-bar');
    const box = (await bar.boundingBox())!;
    await page.mouse.move(box.x + box.width - 60, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 160, box.y + 120, { steps: 8 });
    await page.mouse.up();
    await systemMenu(page).click();
    await expect(entry).not.toHaveAttribute("aria-disabled");
    await entry.click();
    await systemMenu(page).click();
    await expect(entry).toHaveAttribute("aria-disabled", "true");
  });

  test("training load and clock", async ({ page }) => {
    await home(page);
    await expectVisibleEffect(page, () =>
      shell(page).locator(".mb-load").click(),
    );
    await home(page);
    await expectVisibleEffect(page, () =>
      shell(page).locator(".mb-clock").click(),
    );
  });

  test("footer: Über dieses System", async ({ page }) => {
    await home(page);
    const button = page.locator(".foot-os");
    await expectVisibleEffect(page, () => button.click(), button);
  });
});

test.describe("desktop icons and window buttons", () => {
  test.beforeEach(() => desktopOnly());

  test("every desktop icon", async ({ page }) => {
    test.setTimeout(90_000);
    // Links to other sites: a stand-in page instead of the network.
    await page
      .context()
      .route(/^https:\/\//, (route) =>
        route.fulfill({ contentType: "text/html", body: "<p>elsewhere</p>" }),
      );
    await home(page);
    const names = await page
      .locator(".space-start .icon")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-label") ?? el.textContent!),
      );
    expect(names.length).toBeGreaterThan(4);
    for (const [i, name] of names.entries()) {
      await test.step(name.trim(), async () => {
        await home(page);
        const icon = page.locator(".space-start .icon").nth(i);
        await expectVisibleEffect(page, () => icon.click(), icon);
      });
    }
  });

  test("every window folds and unfolds", async ({ page }) => {
    test.setTimeout(120_000);
    await home(page);
    const shades = page.locator("main .win .shade");
    const count = await shades.count();
    expect(count).toBeGreaterThan(8);
    for (let i = 0; i < count; i++) {
      const shade = shades.nth(i);
      const name = (await shade.getAttribute("aria-label")) ?? String(i);
      await test.step(name, async () => {
        await expectVisibleEffect(page, () => shade.click(), shade);
        await expectVisibleEffect(page, () => shade.click(), shade);
      });
    }
  });
});

test.describe("mobile Wohin?", () => {
  test.beforeEach(() => mobileOnly());

  const pill = (page: Page) =>
    page.getByRole("button", { name: /^ywOS, Wohin\?/ });
  const sheet = (page: Page) => page.getByRole("dialog", { name: "Wohin?" });

  test("every entry", async ({ page }) => {
    test.setTimeout(120_000);
    await home(page);
    await pill(page).click();
    const entries = sheet(page).locator("a[href], button");
    const names = await entries.evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-label") ?? el.textContent!.trim()),
    );
    expect(names.length).toBeGreaterThan(10);
    for (const [i, name] of names.entries()) {
      if (name === "Schließen") continue;
      await test.step(name, async () => {
        await home(page);
        // "Home" leads to where the page starts: try it from further down.
        if (name === "Home") {
          await page.evaluate(() =>
            window.scrollTo({ top: 1500, behavior: "instant" }),
          );
        }
        await expectVisibleEffect(page, async () => {
          await pill(page).click();
          await entries.nth(i).click();
        });
      });
    }
  });
});
