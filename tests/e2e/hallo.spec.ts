import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { site } from "@/config/site";

// /hallo: the phone as a business card. Yannik's own tool, so it is full screen, not
// linked and not indexed; the code leads to the plain home page.

const origin = new URL(site.url).origin;
const host = new URL(site.url).host;

test.describe("/hallo", () => {
  test("shows the name, the code to the home page and nothing to save", async ({
    page,
  }) => {
    await page.goto("/hallo?zeit=12:00");
    await expect(
      page.getByRole("heading", { level: 1, name: site.owner }),
    ).toBeVisible();
    const qr = page.getByRole("img", { name: `QR-Code zu ${host}` });
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute("data-payload", origin);
    await expect(page.getByText(host, { exact: true })).toBeVisible();
    // The phone is shown to someone else: nothing on it saves a contact to itself.
    await expect(page.locator("a[download]")).toHaveCount(0);
  });

  test("hides menu bar, pill, dock and footer", async ({ page }) => {
    await page.goto("/hallo");
    for (const chrome of [".shell-desktop", ".shell-mobile", ".foot"]) {
      await expect(page.locator(chrome)).toBeHidden();
    }
  });

  test("follows the day phase", async ({ page }) => {
    await page.goto("/hallo?zeit=22:30");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
    await page.goto("/hallo?zeit=12:00");
    await expect(page.locator("html")).toHaveAttribute("data-phase", "day");
  });

  test("is not indexed and not linked from the home page", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/hallo")).text();
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
      "/hallo",
    );
    await page.goto("/");
    await expect(page.locator('a[href^="/hallo"]')).toHaveCount(0);
  });

  for (const zeit of ["12:00", "22:30"]) {
    test(`passes axe at ${zeit}`, async ({ page }) => {
      await page.goto(`/hallo?zeit=${zeit}`);
      const result = await new AxeBuilder({ page }).analyze();
      const found = result.violations.flatMap((v) =>
        v.nodes.map(
          (n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`,
        ),
      );
      expect(found).toEqual([]);
    });
  }
});

test.describe("/hallo on every screen", { tag: "@layout" }, () => {
  test("fits the width and shows the whole code", async ({ page }) => {
    await page.goto("/hallo");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await page.getByTestId("hallo-qr").boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (!box || !viewport) return;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    // Big enough to scan from an arm's length away.
    expect(box.width).toBeGreaterThanOrEqual(240);
  });
});
