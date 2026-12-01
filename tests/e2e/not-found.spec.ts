import { expect, test, type Page } from "@playwright/test";

import { axe } from "../support/axe";

// The 404 page (src/app/not-found.tsx): the zero of the 404 is a sleeping cat. She wakes
// up and corrects a mistyped address against the real routes (Enter goes there), or
// yawns and sleeps on when nothing fits. Matching itself: tests/unit/not-found.test.ts.

const cat = (page: Page) => page.getByTestId("nf-cat");
const answer = (page: Page) => page.getByTestId("nf-meta");

async function axeViolations(page: Page) {
  const result = await axe(page).include("main").analyze();
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} ${n.target.join(" ")}: ${n.failureSummary}`),
  );
}

test.describe("404", () => {
  test("answers with status 404 and its own title", async ({ page }) => {
    const res = await page.goto("/gibt-es-nicht/wirklich-nicht");
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle(/^Nicht gefunden · /);
    await expect(cat(page)).toBeVisible();
    // The mistyped address the cat rearranges is decoration: not read out letter by letter.
    await expect(page.locator(".nf-stage")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  test("has its h1 while the cat reads the address (HOME-132)", async ({
    page,
  }) => {
    await page.goto("/blgo");
    const heading = page.getByRole("heading", { level: 1 });
    // Before her answer: one heading for the page, replaced by the answer's own.
    await expect(heading).toHaveText("Unter dieser Adresse liegt nichts.");
    await expect(heading).toHaveText("Die Katze meint: Blog.");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("has its h1 and the way home (HOME-132)", async ({ page }) => {
      const res = await page.goto("/gibt-es-nicht");
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Unter dieser Adresse liegt nichts.",
      );
      await expect(
        page.getByRole("link", { name: "Zum Desktop" }),
      ).toHaveAttribute("href", "/");
    });
  });

  test("the cat corrects a typo and Enter goes there", async ({ page }) => {
    await page.goto("/blgo");
    // She wakes up and swipes before the answer shows.
    await expect(cat(page)).toHaveAttribute("data-mood", /awake|swipe/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Die Katze meint: Blog." }),
    ).toBeVisible();
    await expect(answer(page)).toContainText(
      "Unter /blgo liegt nichts. Sie hat einen Dreher gefunden",
    );
    const yes = page.getByRole("link", { name: "Ja, zu Blog" });
    await expect(yes).toHaveAttribute("href", "/blog");
    await expect(
      page.getByRole("link", { name: "Nein, zum Desktop" }),
    ).toHaveAttribute("href", "/");
    expect(await axeViolations(page)).toEqual([]);

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/blog$/);
  });

  test("suggests case studies from the real projects", async ({ page }) => {
    const res = await page.goto("/projekte/fuleivo");
    expect(res?.status()).toBe(404);
    await expect(
      page.getByRole("link", { name: "Ja, zu Fuelivo" }),
    ).toHaveAttribute("href", "/projekte/fuelivo");
    // notFound() in a dynamic route renders the document in the browser, without the
    // <head> scripts: the page still gets its title, the pill and the motion setting.
    await expect(page).toHaveTitle(/^Nicht gefunden · /);
    await expect(page.locator("html")).toHaveAttribute("data-motion", /.+/);
    const shell = test.info().project.metadata.shell;
    const nav = page.locator(shell === "mobile" ? ".pill-nav" : ".dock");
    await expect(nav).toBeVisible();
  });

  test("nothing close: the cat yawns and the way leads home", async ({
    page,
  }) => {
    await page.goto("/xqzv");
    await expect(cat(page)).toHaveAttribute("data-mood", "yawn");
    await expect(cat(page)).toHaveAttribute("data-mood", "asleep");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Nicht mal die Katze weiß, was das heißen soll.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^Ja, zu/ })).toHaveCount(0);
    expect(await axeViolations(page)).toEqual([]);

    // Enter has nothing to take.
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/xqzv$/);
    const home = page.getByRole("link", { name: "Zum Desktop" });
    await expect(home).toHaveAttribute("href", "/");
    await home.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("with reduced motion the answer is there at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/impresum");
    await expect(
      page.getByRole("heading", { name: "Die Katze meint: Impressum." }),
    ).toBeVisible({ timeout: 1500 });
    await expect(cat(page)).toHaveAttribute("data-mood", "asleep");
    await expect(page.locator(".nf-word")).toHaveText("/impressum");
  });

  test("tapping the cat wakes her for another round", async ({ page }) => {
    await page.goto("/zeitmaschiene");
    const yes = page.getByRole("link", { name: "Ja, zu Zeitmaschine" });
    await expect(yes).toBeVisible();
    await expect(cat(page)).toHaveAttribute("data-mood", "asleep");
    await page.getByRole("button", { name: "Nochmal aufwecken" }).click();
    await expect(cat(page)).toHaveAttribute("data-mood", /awake|swipe/);
    // The answer stays, so keyboard focus is never lost.
    await expect(yes).toBeVisible();
    await expect(page.locator(".nf-word")).toHaveText("/zeitmaschine");
  });
});

test.describe("404 layout", { tag: "@layout" }, () => {
  test("fits the screen without horizontal scroll", async ({ page }) => {
    await page.goto(`/${"lange-adresse-".repeat(6)}ende`);
    await expect(
      page.getByRole("heading", { level: 1, name: /Katze/ }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const width = page.viewportSize()!.width;
    for (const el of [page.locator(".nf-num"), page.locator(".nf-word")]) {
      const box = (await el.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  });
});
