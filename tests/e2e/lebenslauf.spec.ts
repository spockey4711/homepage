import { expect, test, type Locator, type Page } from "@playwright/test";

// The CV as PDF (public/lebenslauf): every link points at the German web version, the
// contact row adds the English one. Runs in the desktop and the mobile project.

const DE = "/lebenslauf/Lebenslauf-Yannik-Wuenker.pdf";
const EN = "/lebenslauf/CV-Yannik-Wuenker.pdf";

const isDesktop = () => test.info().project.metadata.shell === "desktop";

async function expectNewTab(link: Locator, href: string) {
  await expect(link).toHaveAttribute("href", href);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
}

async function inView(link: Locator) {
  await link.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await expect(link).toBeVisible();
}

function contactRow(page: Page) {
  return page.locator("#kontakt .contact li").filter({ hasText: "Lebenslauf" });
}

test.describe("CV links", () => {
  test("the contact row links the German PDF and, smaller, the English one", async ({
    page,
  }) => {
    await page.goto("/");
    const row = contactRow(page);
    const de = row.getByRole("link", { name: "Lebenslauf, PDF" });
    const en = row.getByRole("link", { name: "CV (English), PDF" });
    await inView(de);
    await expectNewTab(de, DE);
    await expectNewTab(en, EN);
    await expect(en).toHaveAttribute("hreflang", "en");
    await expect(en).toHaveText("CV (English)");
    await expect(row.locator(".ph")).toHaveCount(0);
    // Both on one line, the English link the smaller one.
    const [a, b] = [(await de.boundingBox())!, (await en.boundingBox())!];
    expect(Math.abs(a.y + a.height - (b.y + b.height))).toBeLessThanOrEqual(4);
    const size = (l: Locator) =>
      l.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(await size(en)).toBeLessThan(await size(de));
  });

  test("the desktop icon opens the German PDF", async ({ page }) => {
    test.skip(!isDesktop(), "desktop icons are desktop only");
    await page.goto("/");
    const icon = page
      .getByRole("list", { name: "Schnellzugriff" })
      .getByRole("link", { name: "Lebenslauf, PDF" });
    await expect(icon).toBeVisible();
    await expectNewTab(icon, DE);
  });

  test("Wohin? finds the CV and opens the German PDF", async ({ page }) => {
    test.skip(isDesktop(), "Wohin? is mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\? Aktuell: / }).tap();
    const panel = page.getByRole("dialog", { name: "Wohin?" });
    await panel.getByRole("searchbox").fill("lebenslauf");
    const hit = panel.getByRole("list", { name: "Treffer" }).getByRole("link");
    await expect(hit.first()).toContainText("Lebenslauf");
    await expect(hit.first()).toContainText("PDF");
    await expectNewTab(hit.first(), DE);
  });

  test("the 2001 page links both PDFs", async ({ page }) => {
    await page.goto("/2001");
    const cell = page.getByRole("row", { name: /Lebenslauf/ });
    await expectNewTab(
      cell.getByRole("link", { name: "Lebenslauf (PDF)" }),
      DE,
    );
    await expectNewTab(
      cell.getByRole("link", { name: "CV (English, PDF)" }),
      EN,
    );
  });

  for (const href of [DE, EN]) {
    test(`${href} is served as a PDF with a short cache`, async ({
      request,
    }) => {
      const res = await request.get(href);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("application/pdf");
      expect(res.headers()["cache-control"]).toBe(
        "public, max-age=3600, must-revalidate",
      );
      expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
    });
  }
});
