import { expect, test, type Locator, type Page } from "@playwright/test";

import { werkbankChip } from "@/content/werkbank";
import { zeitVersions } from "@/content/zeitmaschine";

// The program windows of the desktop, which only a click opens (docs/QUALITAET.md, U3
// and U4). The link crawl in links.spec.ts never sees them. Each one opened shows no
// "[...]" placeholder, not in its frames either, and ends with a way on: scrolled to
// its end, a control (close, a link, a button) is in view and uncovered.

const shell = (page: Page) => page.locator('[data-shell="desktop"]');

async function systemMenu(page: Page, entry: string) {
  await shell(page).getByRole("button", { name: "ywOS Systemmenü" }).click();
  await shell(page).getByRole("menuitem", { name: entry }).click();
}

/** How to open each program and the name of its window. */
const PROGRAMS: { name: string; open: (page: Page) => Promise<void> }[] = [
  {
    name: "Papierkorb",
    open: (page) =>
      page
        .getByRole("button", { name: /^Papierkorb/ })
        .first()
        .click(),
  },
  {
    name: "Zeitmaschine",
    open: (page) =>
      page
        .getByRole("button", {
          name: `Zeitmaschine, ${zeitVersions.length} Versionen dieser Seite`,
        })
        .click(),
  },
  {
    name: "Über dieses System",
    open: (page) => systemMenu(page, "Über dieses System"),
  },
  {
    name: "Systembericht",
    open: async (page) => {
      await systemMenu(page, "Über dieses System");
      await page
        .getByRole("dialog", { name: "Über dieses System" })
        .getByRole("button", { name: /^Systembericht/ })
        .click();
    },
  },
  {
    name: "Benutzer wechseln",
    open: (page) => systemMenu(page, "Benutzer wechseln"),
  },
  {
    name: "Bedienungshilfen",
    open: (page) => systemMenu(page, "Bedienungshilfen"),
  },
  {
    name: "Werkbank",
    open: (page) =>
      page.getByRole("button", { name: werkbankChip, exact: true }).click(),
  },
  {
    name: "Köln",
    open: (page) =>
      shell(page)
        .getByRole("button", { name: /Uhrzeit in Köln/ })
        .click(),
  },
  {
    name: "Zimmer 3D",
    open: (page) =>
      page.getByRole("link", { name: "Zimmer 3D", exact: true }).click(),
  },
];

/** Visible "[...]" placeholders in an element's text. */
const placeholders = (text: string) => text.match(/\[[^\]\n]{2,}\]/g) ?? [];

/** Scrolls everything scrollable in the window, and the page, to the window's end. */
async function scrollToEnd(win: Locator) {
  await win.evaluate((el) => {
    for (const s of [el, ...el.querySelectorAll<HTMLElement>("*")]) {
      if (s.scrollHeight > s.clientHeight + 1) {
        const { overflowY } = getComputedStyle(s);
        if (overflowY === "auto" || overflowY === "scroll")
          s.scrollTop = s.scrollHeight;
      }
    }
    el.scrollIntoView({ block: "end", behavior: "instant" });
  });
}

/** Controls inside the window that are in view and uncovered right now. */
function waysOn(win: Locator) {
  return win.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("a[href], button")].flatMap((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return [];
      if (r.top < 0 || r.bottom > innerHeight) return [];
      if (getComputedStyle(el).visibility === "hidden") return [];
      if (el.closest("[inert]")) return [];
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      if (!hit || !(hit === el || el.contains(hit))) return [];
      return [(el.getAttribute("aria-label") ?? el.textContent ?? "").trim()];
    }),
  );
}

test.describe("program windows", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      test.info().project.metadata.shell !== "desktop",
      "program windows on the desktop; the phone opens sheets and pages",
    );
    // The demo's WebGL build keeps headless Chromium busy (HOME-138); its still image
    // has the same text.
    await page.route("**/demos/zimmer/assets/mount-*.js", (r) => r.abort());
    await page.goto("/?zeit=12:00");
    // Clicks before hydration would only follow the plain links.
    await expect
      .poll(() =>
        shell(page)
          .locator(".mb-logo")
          .evaluate((el) =>
            Object.keys(el).some((k) => k.startsWith("__reactProps")),
          ),
      )
      .toBe(true);
  });

  for (const program of PROGRAMS) {
    test(`${program.name}: no placeholder, a way on at the end`, async ({
      page,
    }) => {
      await program.open(page);
      const win = page
        .getByRole("dialog", { name: new RegExp(`^${program.name}`) })
        .last();
      await expect(win).toBeVisible();
      await expect(win).not.toHaveAttribute("data-opening");

      // U4: no placeholder in the window or the pages it frames.
      expect(placeholders(await win.innerText()), "window").toEqual([]);
      for (const frame of await win.locator("iframe").all()) {
        const body = (await frame.contentFrame()).locator("body");
        await expect(body).not.toBeEmpty();
        expect(
          placeholders(await body.innerText()),
          `frame ${await frame.getAttribute("src")}`,
        ).toEqual([]);
      }

      // U3: at the end, something leads on.
      await scrollToEnd(win);
      await expect
        .poll(() => waysOn(win), { message: `${program.name}: a way on` })
        .not.toEqual([]);
    });
  }
});
