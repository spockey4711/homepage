import { expect, test } from "@playwright/test";

import { featuredProjects } from "@/content/projects";

// Work cards on mobile (docs/MOBIL-FEINPLANUNG.md, section 2): the whole card opens the
// case study, external links stay their own targets, two columns from 600 px.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

test.describe("work cards", { tag: "@mobile" }, () => {
  test("a tap anywhere on the card opens its case study", async ({ page }) => {
    await page.goto("/");
    const card = page.locator('[data-win="devblueprint"]');
    await expect(
      card.getByRole("link", { name: "DevBlueprint, Case Study" }),
    ).toBeAttached();
    // Tap the picture: it lies under the stretched link, so tap by position.
    const shot = card.locator(".shot");
    await shot.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    const box = (await shot.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/projekte\/devblueprint$/);
    await expect(
      page.getByRole("dialog", { name: "DevBlueprint" }),
    ).toBeVisible();
  });

  test("external links and the exploded view stay their own targets", async ({
    page,
  }) => {
    await page.goto("/");
    const hit = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        return (
          document
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            ?.closest("a, button") === el
        );
      });
    expect(await hit('[data-win="fuelivo"] a[href="https://fuelivo.de"]')).toBe(
      true,
    );
    expect(await hit('[data-win="micro-pad"] .explode')).toBe(true);
  });

  test("cards scroll without a backdrop blur", async ({ page }) => {
    await page.goto("/");
    const filters = await page
      .locator(".win-proj")
      .evaluateAll((els) =>
        els.map((el) => getComputedStyle(el).backdropFilter),
      );
    expect(filters).toEqual(["none", "none", "none", "none"]);
  });

  test("Arbeit fits its height budget", async ({ page }) => {
    test.skip(test.info().project.name !== "mobile", "390 x 844 only");
    await page.goto("/");
    const height = await page.locator("#arbeit").evaluate((el) => {
      const top = parseFloat(getComputedStyle(el).paddingTop);
      return el.getBoundingClientRect().height - top;
    });
    // 1,800 px assumed one teaser sentence per card (docs/MOBIL-FEINPLANUNG.md, question
    // 8); with the teasers held to two lines four cards measured 1,828 px, five 2,275 px
    // (docs/adr/0005).
    expect(height).toBeLessThanOrEqual(2300);
  });

  test("teasers show two lines and keep the whole text", async ({ page }) => {
    await page.goto("/");
    const teasers = await page
      .locator(".win-proj .proj-teaser")
      .evaluateAll((els) =>
        els.map((el) => ({
          lines:
            el.getBoundingClientRect().height /
            parseFloat(getComputedStyle(el).lineHeight),
          text: el.textContent ?? "",
        })),
      );
    expect(teasers).toHaveLength(featuredProjects.length);
    for (const t of teasers) expect(t.lines).toBeLessThanOrEqual(2.01);
    // The cut text is still there for screen readers and opens in full with the
    // case study, whose head repeats it.
    const fuelivo = teasers[0]!;
    await page.goto("/projekte/fuelivo");
    await expect(page.locator(".cs-teaser")).toHaveText(fuelivo.text);
  });

  test("two columns from 600 px, one below", async ({ page }) => {
    await page.goto("/");
    const [a, b] = await page
      .locator(".win-proj")
      .evaluateAll((els) =>
        els.slice(0, 2).map((el) => el.getBoundingClientRect().toJSON()),
      );
    if (page.viewportSize()!.width >= 600) {
      expect(b.x).toBeGreaterThan(a.x + a.width);
      // Offset like stacked papers: the second card starts lower.
      expect(b.y).toBeGreaterThan(a.y);
    } else {
      expect(b.x).toBe(a.x);
      expect(b.y).toBeGreaterThan(a.y + a.height);
    }
  });
});
