import { expect, test, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import { dockItems } from "@/config/navigation";

// The case studies by their files (src/content/projects.ts imports pictures, which
// Playwright cannot load).
const FEATURED_SLUGS = fs
  .readdirSync(path.join(process.cwd(), "content", "projekte"))
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.replace(/\.mdx$/, ""));

// Deep links and ways on (docs/QUALITAET.md, U3 and U7): a section of / or of a case
// study opened by its address lands on its heading, in view and not under the menu
// bar; every page ends with a way on; closing a page after a direct visit stays on
// the site. On the desktop and the mobile shell.

const isDesktop = () => test.info().project.metadata.shell === "desktop";

/**
 * The pages a shared link can lead to, one of each kind. Not the demo: its WebGL build
 * keeps headless Chromium's main thread busy for up to half a minute (software
 * rendering, HOME-138); its "Zurück" after a direct visit is in demos.spec.ts.
 */
const PAGES = [
  "/impressum",
  "/datenschutz",
  "/blog",
  "/projekte/fuelivo",
  "/zeitmaschine",
  "/zeitmaschine/astro",
] as const;

/** Places that are no way on from a page's end: the legal pages and files. */
const NOT_ONWARD = /^\/(impressum|datenschutz)$|\.(pdf|xml)$/;

/**
 * The heading sits in the viewport, uncovered: nothing (menu bar, pill) lies on it.
 * Measured by its box, not with toBeInViewport: WebKit's IntersectionObserver can stall
 * under parallel load while the page has long landed (HOME-159).
 */
async function expectInView(page: Page, heading: Locator, what: string) {
  // Polled: the loading screen may still fade out (at most 1 s, C3).
  await expect
    .poll(
      () =>
        heading.evaluate((el) => {
          const r = el.getBoundingClientRect();
          if (r.height === 0) return "no box";
          if (r.top < 0 || r.bottom > innerHeight)
            return `out of view: ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight}`;
          // Left end and middle of the first line: where the eye lands.
          const y = r.top + Math.min(r.height / 2, 12);
          const covered = [r.left + 4, r.left + r.width / 2].some((x) => {
            const hit = document.elementFromPoint(x, y);
            return hit === null || !(hit === el || el.contains(hit));
          });
          return covered ? "covered" : "in view";
        }),
      { message: what },
    )
    .toBe("in view");
}

async function scrollToEnd(page: Page) {
  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  // Scroll-driven chrome (pill, bars) settles.
  await page.waitForTimeout(300);
}

/** Internal links and buttons visible and uncovered in the viewport right now. */
async function waysOn(page: Page, within = "body") {
  return page.locator(within).evaluate((root, here) => {
    return [...root.querySelectorAll<HTMLElement>("a[href], button")].flatMap(
      (el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return [];
        if (r.bottom <= 0 || r.top >= innerHeight) return [];
        if (getComputedStyle(el).visibility === "hidden") return [];
        if (el.closest("[inert]")) return [];
        const x = r.left + r.width / 2;
        const y = Math.max(0, Math.min(r.top + r.height / 2, innerHeight - 1));
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(hit === el || el.contains(hit))) return [];
        const name = (el.getAttribute("aria-label") ?? el.textContent ?? "")
          .trim()
          .replace(/\s+/g, " ");
        if (el instanceof HTMLAnchorElement) {
          const url = new URL(el.href);
          if (url.origin !== location.origin) return [];
          if (url.pathname === here && url.hash === "") return [];
          return [`${name} -> ${url.pathname}${url.hash}`];
        }
        return [`${name} (button)`];
      },
    );
  }, new URL(page.url()).pathname);
}

test.describe("deep links", { tag: "@browsers" }, () => {
  for (const { anchor, label } of dockItems.filter(
    (d) => d.anchor !== "start",
  )) {
    test(`/#${anchor} lands on "${label}" below the menu bar`, async ({
      page,
    }) => {
      await page.goto(`/#${anchor}`);
      await page.waitForLoadState("load");
      const section = page.locator(`#${anchor}`);
      const labelledBy = await section.getAttribute("aria-labelledby");
      const heading = labelledBy
        ? page.locator(`[id="${labelledBy}"]`)
        : section.locator("h1, h2").first();
      await expectInView(page, heading, `/#${anchor}`);
    });
  }

  for (const slug of FEATURED_SLUGS) {
    test(`/projekte/${slug}#<section> lands on that section`, async ({
      page,
    }) => {
      await page.goto(`/projekte/${slug}`);
      const sections = page.locator("main .cs-body h2, main h2").filter({
        visible: true,
      });
      const ids = await sections.evaluateAll((hs) => hs.map((h) => h.id));
      expect(ids.length).toBeGreaterThan(0);
      expect(
        ids.filter((id) => id === ""),
        "every section has an id",
      ).toEqual([]);
      // The last section is the hardest: little below it to scroll into.
      const last = ids.at(-1)!;
      await page.goto(`/projekte/${slug}#${last}`);
      await page.waitForLoadState("load");
      await expectInView(
        page,
        page.locator(`main [id="${last}"]`),
        `/projekte/${slug}#${last}`,
      );
    });
  }
});

test.describe("ways on", () => {
  for (const path of PAGES) {
    test(`${path} ends with a way on`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("load");
      await scrollToEnd(page);
      const ways = (await waysOn(page)).filter(
        (w) => !NOT_ONWARD.test(w.split(" -> ")[1] ?? ""),
      );
      expect(ways, `${path}: a way on at the end`).not.toEqual([]);
    });
  }

  test("a case study ends with the next project", async ({ page }) => {
    for (const slug of FEATURED_SLUGS) {
      await page.goto(`/projekte/${slug}`);
      await scrollToEnd(page);
      const ways = await waysOn(page, "main");
      expect(
        ways.some((w) => /-> \/projekte\/[^/#]+$/.test(w)),
        `${slug}: ${ways.join(", ")}`,
      ).toBe(true);
    }
  });

  test("a case study window ends with the next project", async ({ page }) => {
    // HOME-56: the same card as on the page, at the end of the window over the desktop.
    test.skip(!isDesktop(), "case studies are full pages on the phone");
    const slug = FEATURED_SLUGS[0]!;
    await page.goto("/");
    const open = page
      .locator(`[data-win="${slug}"]`)
      .getByRole("link", { name: /Case Study/ });
    await open.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await open.click();
    await expect(page).toHaveURL(new RegExp(`/projekte/${slug}$`));
    const win = page.locator(".fwin-case");
    await expect(win).not.toHaveAttribute("data-opening");
    await win
      .locator(".fwin-body")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    const next = win.locator(".cs-next a");
    await expect(next).toBeInViewport({ ratio: 1 });
    const href = await next.getAttribute("href");
    expect(href).toMatch(/^\/projekte\/[^/#]+$/);
    expect(href).not.toBe(`/projekte/${slug}`);
    const name = (await next.locator("b").textContent())!;
    await next.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(
      page.locator(".fwin-case .cs-title", { hasText: name }),
    ).toBeVisible();
  });

  test("closing a page after a direct visit stays on the site", async ({
    page,
  }) => {
    // U7: someone who came by a shared link has no history on the site.
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("load");
      const origin = new URL(page.url()).origin;
      const close = isDesktop()
        ? page.locator("main .shade-x").first()
        : page
            .getByRole("link", { name: /^(Zurück|Übersicht)$/ })
            .filter({ visible: true })
            .first();
      // Mobile legal pages and the blog list keep the ywOS pill: no close there.
      if ((await close.count()) === 0) {
        expect(isDesktop(), `${path}: a close control`).toBe(false);
        continue;
      }
      await close.click();
      await expect(page, `${path}: left the page`).not.toHaveURL(
        new RegExp(`${path}$`),
      );
      expect(new URL(page.url()).origin, `${path}: still on the site`).toBe(
        origin,
      );
      await expect(page.locator("main").first()).toBeVisible();
    }
  });
});
