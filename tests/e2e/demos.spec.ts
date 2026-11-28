import { expect, test, type Page } from "@playwright/test";

// Static demos from public/demos: a window on the desktop, a full page on mobile.
// The 3D bundle itself is blocked here: rendering it in software WebGL takes the CPU the
// parallel tests need. What runs is the page shell with its still image and fallback.

const DEMO = "/demos/zimmer/index.html";

async function block3d(page: Page) {
  await page.route("**/demos/zimmer/assets/mount-*.js", (r) => r.abort());
}

test.describe("Zimmer 3D demo", () => {
  test.skip(
    () => !["desktop", "mobile"].includes(test.info().project.name),
    "desktop and mobile only",
  );

  test("opens from the Finder", async ({ page }) => {
    await block3d(page);
    await page.goto("/");
    const mobile = test.info().project.metadata.shell === "mobile";
    // Mobile: the Finder loads folded; the entry lives in "fertig".
    if (mobile)
      await page
        .locator(".f-tiles")
        .getByRole("button", { name: /^fertig/ })
        .click();
    const link = page.getByRole("link", { name: "Zimmer 3D", exact: true });
    await expect(link).toHaveAttribute("href", DEMO);
    await link.click();
    if (!mobile) {
      const win = page.getByRole("dialog", { name: "Zimmer 3D" });
      await expect(win).toBeVisible();
      await expect(win.locator("iframe")).toHaveAttribute("src", DEMO);
      await expect(
        win.frameLocator("iframe").getByRole("img", { name: /Mein Zimmer/ }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/$/);
      await page.keyboard.press("Escape");
      await expect(win).toHaveCount(0);
    } else {
      await expect(page).toHaveURL(DEMO);
    }
  });

  test("shows a still image when the 3D view cannot load", async ({ page }) => {
    await block3d(page);
    await page.goto(DEMO);
    await expect(page).toHaveTitle("Zimmer 3D");
    await expect(page.getByRole("img", { name: /Mein Zimmer/ })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Standbild");
  });
});
