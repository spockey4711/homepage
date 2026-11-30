import { expect, test, type Page } from "@playwright/test";

// Mobile loading screen (src/lib/boot, docs/MOBIL-FEINPLANUNG.md section 3). Playwright
// is an automated browser, so the screen only shows with ?boot=1.

const onShell = (id: "desktop" | "mobile") =>
  test.skip(test.info().project.metadata.shell !== id, `${id} shell only`);

interface BootFrame {
  /** Laid out over the whole viewport (not display: none). */
  covers: boolean;
  text: string;
  ariaHidden: string | null;
  /** End time of every animation of the screen, fade-out included, in ms. */
  ends: number[];
}

interface BootProbe {
  /** <html data-boot> was set at some point in this document's life. */
  shown: boolean;
  /** The screen as first seen with its animations. */
  frame: BootFrame | null;
  /** Set if reading the frame threw, so a failure names the reason. */
  error: string | null;
}

/**
 * Watches every document of the page from before its first script: whether the loading
 * screen ever shows, and how it looks once its animations exist. Asserting on this record
 * instead of polling the live page keeps the tests independent of load. A screen that
 * showed by mistake and faded again still counts, and one that ended before a slow test
 * runner looked is still recorded: the first animation frame or the first animationstart
 * of the screen, whichever comes first, reads it while data-boot is still set (WebKit
 * under load may run no frame callback before the screen is over). `holdFade` pauses the
 * regular fade from then on.
 */
async function probeBoot(page: Page, { holdFade = false } = {}) {
  await page.addInitScript((hold: boolean) => {
    const probe: BootProbe = { shown: false, frame: null, error: null };
    (window as Window & { bootProbe?: BootProbe }).bootProbe = probe;
    // <html> may not exist yet when this runs; read it on use.
    const booting = () =>
      document.documentElement?.hasAttribute("data-boot") ?? false;
    /** Records the screen once its animations exist; true when done. */
    const record = (): boolean => {
      if (probe.frame || !booting()) return true;
      const screen = document.querySelector(".boot-screen");
      if (!screen) return false;
      const animations = document.getAnimations().filter((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target instanceof Element && screen.contains(target);
      });
      if (animations.length === 0) return false;
      try {
        if (hold) {
          for (const a of animations)
            if ((a as CSSAnimation).animationName === "boot-out") a.pause();
        }
        const box = screen.getBoundingClientRect();
        probe.frame = {
          covers:
            getComputedStyle(screen).display !== "none" &&
            box.width >= innerWidth &&
            box.height >= innerHeight,
          text: screen.textContent ?? "",
          ariaHidden: screen.getAttribute("aria-hidden"),
          ends: animations.map((a) =>
            Number(a.effect!.getComputedTiming().endTime),
          ),
        };
      } catch (error) {
        probe.error = String(error);
      }
      return true;
    };
    const onFrame = () => {
      if (!record()) requestAnimationFrame(onFrame);
    };
    // Capture on window runs before the page's own animationend handler.
    addEventListener("animationstart", () => record(), { capture: true });
    new MutationObserver((_, observer) => {
      if (!booting()) return;
      observer.disconnect();
      probe.shown = true;
      requestAnimationFrame(onFrame);
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-boot"],
    });
  }, holdFade);
}

/** The probe's record of the current document; the head script has run by DOMContentLoaded. */
function bootProbe(page: Page): Promise<BootProbe> {
  return page.evaluate(
    () => (window as Window & { bootProbe?: BootProbe }).bootProbe!,
  );
}

/** The probe's first frame of the screen, once drawn. */
async function bootFrame(page: Page): Promise<BootFrame> {
  await expect
    .poll(
      async () => {
        const { frame, error } = await bootProbe(page);
        return frame ?? error;
      },
      { message: "the loading screen is recorded" },
    )
    .toMatchObject({ ends: expect.any(Array) });
  return (await bootProbe(page)).frame!;
}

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
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-boot"],
        });
      }),
  );
}

test.describe("loading screen", { tag: "@mobile" }, () => {
  test("shows on the first visit and ends by itself within 1 s", async ({
    page,
  }) => {
    onShell("mobile");
    await probeBoot(page);
    await page.goto("/?boot=1", { waitUntil: "commit" });
    const frame = await bootFrame(page);
    expect(frame.covers).toBe(true);
    expect(frame.text).toContain("Yannik Wünker");
    expect(frame.text).toContain("Wünkernel lädt");
    // Decorative only: nothing of it in the accessibility tree.
    expect(frame.ariaHidden).toBe("true");
    // Ends by itself within 1 s: every animation of the screen, fade-out included, is
    // over by then. Read from the animations' own timing, not the wall clock: under a
    // parallel run the browser's frames lag behind, which says nothing about the screen.
    expect(frame.ends.length).toBeGreaterThan(0);
    expect(Math.max(...frame.ends)).toBeLessThanOrEqual(1000);
    // And it does end: <html data-boot> goes once the fade is over.
    await bootGoneAt(page);
    await expect(page.locator(".boot-screen")).toBeHidden();
  });

  test("a tap skips it and does not trigger what lies beneath", async ({
    page,
  }) => {
    onShell("mobile");
    // Which fade ends it: the short skip fade, not the regular one. The regular one is
    // held from the first frame, so a slow machine cannot let it run out before the tap.
    await probeBoot(page, { holdFade: true });
    await page.goto("/?boot=1", { waitUntil: "commit" });
    expect((await bootFrame(page)).covers).toBe(true);
    await expect(page.locator(".boot-screen")).toBeVisible();
    await page.evaluate(() => {
      const w = window as Window & { bootEnded?: Promise<string> };
      w.bootEnded = new Promise((resolve) =>
        document.addEventListener("animationend", (e) => {
          if (/^boot-(out|skip)$/.test(e.animationName))
            resolve(e.animationName);
        }),
      );
    });
    // Tap right onto the pill under the screen.
    const pill = page.locator('[data-shell="mobile"] .pill');
    const box = (await pill.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    const ended = page.evaluate(
      () => (window as Window & { bootEnded?: Promise<string> }).bootEnded,
    );
    expect(await ended).toBe("boot-skip");
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
    await expect(page.locator(".boot-screen")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");
    await expect(pill).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // Only that one tap was swallowed: the next one opens "Wohin?".
    await page.waitForLoadState();
    await pill.tap();
    await expect(pill).toHaveAttribute("aria-expanded", "true");
  });

  test("a skip without a click does not swallow the next tap", async ({
    page,
  }) => {
    onShell("mobile");
    // A swipe, or a tap WebKit drops because the screen fades under the finger, skips
    // the screen with a pointerdown but brings no click. The next tap is a new gesture
    // and must count, however quickly it follows.
    await probeBoot(page, { holdFade: true });
    await page.goto("/?boot=1", { waitUntil: "commit" });
    await expect(page.locator(".boot-screen")).toBeVisible();
    await page.waitForLoadState();
    await page.evaluate(() =>
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerType: "touch",
        }),
      ),
    );
    await expect(page.locator("html")).not.toHaveAttribute("data-boot");
    const pill = page.locator('[data-shell="mobile"] .pill');
    await pill.tap();
    await expect(pill).toHaveAttribute("aria-expanded", "true");
  });

  test("does not show on reload, deep links or coming from the site", async ({
    page,
    baseURL,
  }) => {
    onShell("mobile");
    // The head script decides before the first paint, so each page is settled by
    // DOMContentLoaded; the probe would also catch a screen that came and went.
    const opts = { waitUntil: "domcontentloaded" } as const;
    await probeBoot(page);
    await page.goto("/?boot=1", opts);
    expect((await bootProbe(page)).shown).toBe(true);

    await page.reload(opts);
    expect((await bootProbe(page)).shown).toBe(false);

    await page.goto("/projekte/fuelivo?boot=1", opts);
    expect((await bootProbe(page)).shown).toBe(false);

    await page.goto("/?boot=1", { ...opts, referer: `${baseURL}/impressum` });
    expect((await bootProbe(page)).shown).toBe(false);
  });

  test("does not show without ?boot=1 in an automated browser", async ({
    page,
  }) => {
    onShell("mobile");
    await probeBoot(page);
    await page.goto("/");
    expect((await bootProbe(page)).shown).toBe(false);
    await expect(page.locator(".boot-screen")).toBeHidden();
  });

  test("does not show with reduced motion", async ({ page }) => {
    onShell("mobile");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await probeBoot(page);
    await page.goto("/?boot=1");
    expect((await bootProbe(page)).shown).toBe(false);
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
    await probeBoot(page);
    await page.goto("/?boot=1");
    expect((await bootProbe(page)).shown).toBe(false);
    await expect(page.locator(".boot-screen")).toBeHidden();
  });
});
