import { expect, test, type Page } from "@playwright/test";

import { axe, settled } from "../support/axe";

// docs/QUALITAET.md, U2: on touch screens every target is at least 44 x 44 CSS pixels.
// axe's target-size (on in every scan through tests/support/axe.ts) only asks for the AA
// minimum of 24 x 24; this measures the 44 on the phone. Links inside running text are
// exempt (WCAG 2.5.5, "inline"), as are targets hidden or made inert by an open layer.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

const MIN = 44;

/**
 * Known gaps whose fix needs a design decision, each a Plane item. Remove the line once
 * the item is done; docs/QUALITAET.md asks for every exception to be tracked.
 */
const KNOWN: Record<string, string> = {
  // Wrapped rows 4 px apart: a 44 px hit area would reach into the next row.
  ".zm-paged .zm-mark": "HOME-130",
  // Both pseudo-elements draw the X; case study and demo hide it on the phone.
  ".zm-page .shade-x": "HOME-131",
};

/**
 * Every visible, operable target whose hit area is under 44 x 44, as
 * "tag.class "name": w x h". The hit area is what answers a touch, not the painted box:
 * a stretched link or a ::before that widens a small button counts, a neighbour that
 * covers part of it does not. Each target is scrolled into view and hit-tested along a
 * cross through its centre, 44 wide and 44 tall (a cross, not the square: round buttons
 * do not answer in their corners). `scope` limits the check to one layer.
 */
async function smallTargets(page: Page, scope = "body") {
  // A window still growing out of its card is not where a finger will find it.
  await settled(page);
  return page.evaluate(
    ({ min, scope, known }) => {
      const selector = [
        "a[href]",
        "button",
        "input:not([type=hidden])",
        "select",
        "textarea",
        "summary",
        "[role=button]",
        "[role=link]",
        "[role=tab]",
        "[role=option]",
        "[role=menuitem]",
        "[role=switch]",
        "[role=checkbox]",
        "[role=radio]",
      ].join(",");
      const describe = (el: Element, box: DOMRect) => {
        const name =
          el.getAttribute("aria-label") ??
          (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
        const cls = el.classList.length
          ? `.${[...el.classList].join(".")}`
          : "";
        return `${el.tagName.toLowerCase()}${cls} "${name}": ${Math.round(box.width)} x ${Math.round(box.height)}`;
      };
      // Just inside the arms, so a target of exactly 44 passes.
      const reach = min / 2 - 1;
      const arm = [-reach, -reach / 2, reach / 2, reach];
      const cross: [number, number][] = [
        [0, 0],
        ...arm.map((d): [number, number] => [d, 0]),
        ...arm.map((d): [number, number] => [0, d]),
      ];
      const found: string[] = [];
      const root = document.querySelector(scope);
      if (!root) throw new Error(`no ${scope}`);
      for (const el of root.querySelectorAll<HTMLElement>(selector)) {
        if (el.closest("[inert], [aria-hidden=true]")) continue;
        if (known.some((s) => el.matches(s))) continue;
        if (
          !el.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          })
        )
          continue;
        const style = getComputedStyle(el);
        if (style.pointerEvents === "none") continue;
        // A link in a line of text: its size is the text's (WCAG 2.5.5 exception).
        if (
          style.display === "inline" &&
          el.closest("p, li, dd, td, figcaption")
        )
          continue;
        // A native radio or checkbox: the label around it is the target.
        const target =
          el instanceof HTMLInputElement &&
          (el.type === "radio" || el.type === "checkbox") &&
          el.labels?.[0]
            ? el.labels[0]
            : el;
        target.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: "instant",
        });
        const box = target.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        // Off screen until focused (the skip link): no finger reaches it.
        if (
          box.bottom <= 0 ||
          box.right <= 0 ||
          box.top >= innerHeight ||
          box.left >= innerWidth
        )
          continue;
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        // The first point a touch would miss it at, and what it hits there.
        let miss = "";
        for (const [dx, dy] of cross) {
          const hit = document.elementFromPoint(cx + dx, cy + dy);
          if (hit && (el.contains(hit) || target.contains(hit))) continue;
          const what = hit
            ? `${hit.tagName.toLowerCase()}.${[...hit.classList].join(".")}`
            : "nothing";
          miss ||= ` (${Math.round(dx)}, ${Math.round(dy)} hits ${what})`;
        }
        if (miss) found.push(describe(el, box) + miss);
      }
      return found;
    },
    { min: MIN, scope, known: Object.keys(KNOWN) },
  );
}

const PAGES = [
  "/",
  "/projekte/fuelivo",
  "/projekte/micro-pad",
  "/impressum",
  "/datenschutz",
  "/blog",
  "/blog/typografie",
  "/hallo",
  "/zeitmaschine",
  "/zeitmaschine/webpage",
  "/demos/zimmer",
  "/gibt-es-nicht",
];

test.describe("touch targets", { tag: "@mobile" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/demos/*/assets/mount-*.js", (r) => r.abort());
  });

  for (const path of PAGES) {
    test(`at least 44 x 44 on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1 }).first(),
      ).toBeVisible();
      expect(await smallTargets(page)).toEqual([]);
    });
  }

  test("at least 44 x 44 in Wohin?", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
    await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeVisible();
    expect(await smallTargets(page, "#wohin")).toEqual([]);
  });

  test("at least 44 x 44 in the case study window", async ({ page }) => {
    await page.goto("/");
    const link = page
      .locator('[data-win="micro-pad"]')
      .getByRole("link", { name: /Case Study/ });
    await link.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await link.click();
    await expect(page.locator('[data-win="case-micro-pad"]')).toBeVisible();
    expect(await smallTargets(page, '[data-win="case-micro-pad"]')).toEqual([]);
  });

  test("axe runs target-size in the shared scans", async ({ page }) => {
    await page.goto("/");
    const result = await axe(page).analyze();
    const ran = [...result.passes, ...result.violations].map((r) => r.id);
    expect(ran).toContain("target-size");
  });
});
