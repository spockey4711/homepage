import { expect, test } from "@playwright/test";

// Über mich and Kontakt on mobile (docs/MOBIL-FEINPLANUNG.md, section 2), and the page
// length budget that the compact sections add up to (section 1).

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

test.describe("about and contact", { tag: "@mobile" }, () => {
  test("the monitor is a line in Über mich and unfolds", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-win="monitor"]')).toBeHidden();
    const monitor = page.locator("#ueber .mon-mini");
    const line = monitor.locator("summary");
    await line.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await expect(line).toContainText("Trainingslast");
    // The numbers stream in after the shell: measure the real row, not the
    // placeholder it replaces.
    await expect(line).not.toContainText("-- %");
    // One line where the card has room, name and note wrap to two lines each where
    // it has not (a small phone, zoom), never cut (docs/adr/0008, HOME-148).
    const lines = () =>
      line.evaluate((el) =>
        Array.from(el.querySelectorAll(".mon-mini-k > *"), (part) => {
          const range = document.createRange();
          range.selectNodeContents(part);
          const tops = new Set(
            Array.from(range.getClientRects(), (r) => Math.round(r.top)),
          );
          return {
            lines: tops.size,
            cut: part.scrollWidth > part.clientWidth + 1,
          };
        }),
      );
    await expect
      .poll(async () => (await line.boundingBox())?.height ?? Infinity)
      .toBeLessThanOrEqual(page.viewportSize()!.width >= 390 ? 64 : 100);
    for (const part of await lines()) {
      expect(part.cut).toBe(false);
      expect(part.lines).toBeLessThanOrEqual(2);
    }
    const rows = monitor.locator(".mon-mini-list li");
    await expect(rows.first()).toBeHidden();
    await line.tap();
    // One row per sport, as many as the sport chips.
    const sports = await page.locator("#ueber .sport li").count();
    await expect(rows).toHaveCount(sports);
    await expect(rows.first()).toBeVisible();
  });

  test("a longer text shows its first paragraph until Weiterlesen", async ({
    page,
  }) => {
    await page.goto("/");
    const text = page.locator("#ueber .about-text");
    const more = page.getByRole("button", { name: "Weiterlesen" });
    // One paragraph (today's placeholder): nothing to unfold.
    if ((await text.locator(":scope > *").count()) < 2) {
      await expect(more).toBeHidden();
      await text.evaluate((el) => {
        const p = document.createElement("p");
        p.textContent = "Zweiter Absatz";
        el.append(p);
      });
    }
    const rest = text.locator(":scope > *").nth(1);
    await expect(rest).toBeHidden();
    await more.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await more.tap();
    await expect(rest).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Weniger anzeigen" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  test("contact rows are big enough to tap", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 2, name: "Kontakt" }),
    ).toBeVisible();
    const heights = await page
      .locator("#kontakt .contact li")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(52);
  });

  test("Über mich and Kontakt side by side from 600 px", async ({ page }) => {
    await page.goto("/");
    const about = (await page.locator(".win-about").boundingBox())!;
    const contact = (await page.locator("#kontakt").boundingBox())!;
    if (page.viewportSize()!.width >= 600)
      expect(contact.x).toBeGreaterThanOrEqual(about.x + about.width);
    else expect(contact.y).toBeGreaterThanOrEqual(about.y + about.height);
  });
});

test.describe("page length", { tag: "@mobile" }, () => {
  // Finder folded, as the page loads (docs/MOBIL-FEINPLANUNG.md, section 1). The phone's
  // budget grew from 4200 for the Werkbank live chip, both grew for the fifth work card
  // (ADR 0005, Abweichungen).
  const BUDGET: Record<string, number> = {
    mobile: 4700,
    "tablet-portrait": 3700,
  };

  test("stays within its budget", async ({ page }) => {
    const budget = BUDGET[test.info().project.name];
    test.skip(!budget, "390 x 844 and 820 x 1180 only");
    await page.goto("/?zeit=12:00");
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    expect(height).toBeLessThanOrEqual(budget!);
  });
});
