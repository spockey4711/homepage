import { expect, test, type Page } from "@playwright/test";

// Mobile loading screen (src/lib/boot, docs/MOBIL-FEINPLANUNG.md section 3). Playwright
// is an automated browser, so the screen only shows with ?boot=1.

const onShell = (id: "desktop" | "mobile") =>
  test.skip(test.info().project.metadata.shell !== id, `${id} shell only`);

/** Milliseconds since navigation start until <html data-boot> is gone. */
function bootGoneAt(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const root = document.documentElement;
        if (!root.hasAttribute("data-boot")) return resolve(performance.now());
        new MutationObserver((_, obs) => {
          if (root.hasAttribute("data-boot")) return;
          obs.disconnect();
          resolve(performance.now());
        }).observe(root, { attributes: true, attributeFilter: ["data-boot"] });
      }),
  );
}

test.describe("loading screen", { tag: "@mobile" }, () => {
  test("shows on the first visit and is gone after at most 1.2 s", async ({
    page,
  }) => {
    onShell("mobile");
    await page.goto("/?boot=1", { waitUntil: "commit" });
    const screen = page.locator(".boot-screen");
    await expect(screen).toBeVisible();
    await expect(screen).toContainText("Yannik Wünker");
    await expect(screen).toContainText("Wünkernel lädt");
    // Decorative only: nothing of it in the accessibility tree.
    await expect(screen).toHaveAttribute("aria-hidden", "true");
    expect(await bootGoneAt(page)).toBeLessThanOrEqual(1200);
    await expect(screen).toBeHidden();
  });

  test("a tap skips it and does not trigger what lies beneath", async ({
    page,
  }) => {
    onShell("mobile");
    await page.goto("/?boot=1");
    await expect(page.locator(".boot-screen")).toBeVisible();
    // Tap right onto the pill under the screen.
    const pill = page.locator('[data-shell="mobile"] .pill');
    const box = (await pill.boundingBox())!;
    const start = await page.evaluate(() => performance.now());
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    const gone = await bootGoneAt(page);
    expect(gone - start).toBeLessThan(500);
    await expect(page.locator(".boot-screen")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");
    await expect(pill).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("does not show on reload, deep links or coming from the site", async ({
    page,
    baseURL,
  }) => {
    onShell("mobile");
    await page.goto("/?boot=1");
    await bootGoneAt(page);
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");

    await page.goto("/projekte/fuelivo?boot=1");
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");

    await page.goto("/?boot=1", { referer: `${baseURL}/impressum` });
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
  });

  test("does not show without ?boot=1 in an automated browser", async ({
    page,
  }) => {
    onShell("mobile");
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
    await expect(page.locator(".boot-screen")).toBeHidden();
  });

  test("does not show with reduced motion", async ({ page }) => {
    onShell("mobile");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?boot=1");
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
    await expect(page.locator(".boot-screen")).toBeHidden();
  });

  test("does not hide the largest contentful paint behind itself", async ({
    page,
  }) => {
    onShell("mobile");
    await page.goto("/?boot=1");
    await bootGoneAt(page);
    const lcp = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          new PerformanceObserver((list) => {
            const entries = list.getEntries() as (PerformanceEntry & {
              element?: Element | null;
            })[];
            const last = entries.at(-1)?.element;
            resolve(
              last ? (last.closest(".boot-screen") ? "boot" : "page") : "none",
            );
          }).observe({ type: "largest-contentful-paint", buffered: true });
        }),
    );
    expect(lcp).toBe("page");
  });
});

test.describe("loading screen without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("does not show", { tag: "@mobile" }, async ({ page }) => {
    onShell("mobile");
    await page.goto("/?boot=1");
    await expect(page.locator(".boot-screen")).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: "Yannik Wünker" }),
    ).toBeVisible();
  });
});

test.describe("loading screen on the desktop", { tag: "@layout" }, () => {
  test("never shows", async ({ page }) => {
    onShell("desktop");
    await page.goto("/?boot=1");
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
    await expect(page.locator(".boot-screen")).toBeHidden();
  });
});
