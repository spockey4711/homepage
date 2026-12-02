import { expect, test } from "@playwright/test";

import { CASE_STUDIES, PAGES } from "../support/pages";

// Content rules a browser can check (docs/QUALITAET.md, K1 and K2).

/** The site's one language. */
const LANG = "de";

/** Static builds served as they are (public/), with their own <html>. */
const STATIC = ["/2001", "/demos/zimmer/index.html"];

/** Pages the server sends without <html lang> today, with the item that tracks them. */
const KNOWN_NO_LANG: Record<string, string> = {
  "/projekte/gibt-es-nicht": "HOME-175",
};

test.describe("language", () => {
  test("every page says it is German, and a part in another language says so", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const alternates = new Map<string, string[]>();
    for (const path of ["/", ...PAGES, ...STATIC]) {
      const response = await page.goto(path);
      // From the HTML the server sends, not the DOM: React sets the root layout's
      // attributes again on hydration, which would hide a page without them.
      const served =
        /<html\b[^>]*\blang="([^"]*)"/.exec(
          (await response?.text()) ?? "",
        )?.[1] ?? "";
      const seen = await page.evaluate(() => ({
        // Parts in another language (the English CV link): valid tags only.
        parts: [...document.querySelectorAll("body [lang]")].map((el) =>
          el.getAttribute("lang")!,
        ),
        alternates: [
          ...document.querySelectorAll<HTMLLinkElement>(
            'link[rel="alternate"][hreflang]',
          ),
        ]
          .map((l) => l.hreflang)
          .sort(),
      }));
      if (path in KNOWN_NO_LANG) {
        test.info().annotations.push({
          type: "no lang",
          description: `${path} (${KNOWN_NO_LANG[path]})`,
        });
      } else {
        expect.soft(served, `${path}: <html lang>`).toBe(LANG);
      }
      for (const tag of seen.parts) {
        expect
          .soft(
            () => Intl.getCanonicalLocales(tag),
            `${path}: lang="${tag}" is a language tag`,
          )
          .not.toThrow();
      }
      alternates.set(path, seen.alternates);
    }
    // A second language, once there is one, is complete: every page names the same
    // translations (K2). Today there is none.
    const sets = new Set([...alternates.values()].map((a) => a.join(",")));
    expect([...sets], "the same translations on every page").toHaveLength(1);
  });

  for (const [path, item] of Object.entries(KNOWN_NO_LANG)) {
    test(`${path} is served with <html lang> (${item})`, async ({ page }) => {
      test.fixme(
        true,
        `${item}: notFound() in a dynamic route sends Next's error shell`,
      );
      const html = (await (await page.goto(path))?.text()) ?? "";
      expect(/<html\b[^>]*\blang="([^"]*)"/.exec(html)?.[1]).toBe(LANG);
    });
  }

  test("every known finding is still a page", () => {
    for (const path of Object.keys(KNOWN_NO_LANG))
      expect(PAGES, path).toContain(path);
  });
});

/** Case studies with fewer than three visuals today, with the item that tracks them. */
const KNOWN_FEW_VISUALS: Record<string, string> = {
  devblueprint: "HOME-55",
  fuelivo: "HOME-55",
  "hockey-videoanalyse": "HOME-55",
  "iw-patentdaten": "HOME-55",
  "micro-pad": "HOME-55",
};

/** Visuals of a case study page: figures, videos and frames, in reading order. */
async function visuals(page: import("@playwright/test").Page, slug: string) {
  await page.goto(`/projekte/${slug}`);
  return page.locator("main").evaluate((main) => {
    const all = [...main.querySelectorAll("figure, video, iframe")].filter(
      (el) => !el.parentElement?.closest("figure"),
    );
    const firstSection = main.querySelector("h2");
    return {
      count: all.length,
      firstBeforeText:
        all.length > 0 &&
        firstSection !== null &&
        Boolean(
          all[0]!.compareDocumentPosition(firstSection) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
    };
  });
}

test.describe("case study visuals", () => {
  for (const slug of CASE_STUDIES) {
    test(`${slug}: a visual before the first section, three in all`, async ({
      page,
    }) => {
      const seen = await visuals(page, slug);
      expect(seen.firstBeforeText, "a visual before the first section").toBe(
        true,
      );
      if (slug in KNOWN_FEW_VISUALS) {
        test.info().annotations.push({
          type: "few visuals",
          description: `${slug}: ${seen.count} (${KNOWN_FEW_VISUALS[slug]})`,
        });
        return;
      }
      expect(seen.count, "visuals").toBeGreaterThanOrEqual(3);
    });
  }

  for (const [slug, item] of Object.entries(KNOWN_FEW_VISUALS)) {
    test(`${slug} has three visuals (${item})`, async ({ page }) => {
      test.fixme(true, `${item}: the case study needs more visuals`);
      expect((await visuals(page, slug)).count).toBeGreaterThanOrEqual(3);
    });
  }

  test("every known finding is still a case study", () => {
    for (const slug of Object.keys(KNOWN_FEW_VISUALS))
      expect(CASE_STUDIES, slug).toContain(slug);
  });
});
