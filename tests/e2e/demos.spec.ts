import { expect, test, type Page } from "@playwright/test";

// Static demos from public/demos: a window on the desktop, on mobile the page /demos/<id>
// that frames the build edge to edge with the back pill.
// The 3D bundle itself is blocked here: rendering it in software WebGL takes the CPU the
// parallel tests need. What runs is the page shell with its still image and fallback.

const DEMO = "/demos/zimmer/index.html";
const PAGE = "/demos/zimmer";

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
    await expect(link).toHaveAttribute("href", PAGE);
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
      await expect(page).toHaveURL(PAGE);
      await expect(
        page.getByRole("heading", { level: 1, name: "Zimmer 3D" }),
      ).toBeAttached();
      const frame = page.locator("iframe");
      await expect(frame).toHaveAttribute("src", DEMO);
      // Edge to edge: the frame fills the screen down to the legal line (HOME-142),
      // which ends at the bottom edge.
      const box = (await frame.boundingBox())!;
      const legal = (await page.locator(".demo-legal").boundingBox())!;
      const vp = page.viewportSize()!;
      expect(Math.round(box.width)).toBe(vp.width);
      expect(Math.round(box.y)).toBe(0);
      expect(Math.round(box.y + box.height)).toBe(Math.round(legal.y));
      expect(Math.round(legal.y + legal.height)).toBe(vp.height);
      await expect(
        page.frameLocator("iframe").getByRole("img", { name: /Mein Zimmer/ }),
      ).toBeVisible();
      // The back pill takes the ywOS pill's place and leads to the Finder.
      await expect(
        page.getByRole("button", { name: /^ywOS, Wohin\?/ }),
      ).toBeHidden();
      await page.getByRole("link", { name: "Zurück", exact: true }).click();
      await expect(page).toHaveURL(/\/#dateien$/);
    }
  });

  test("Wohin leads to the demo page on mobile", async ({ page }) => {
    test.skip(
      test.info().project.metadata.shell !== "mobile",
      "Wohin is mobile only",
    );
    await block3d(page);
    await page.goto("/");
    await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).click();
    const panel = page.getByRole("dialog", { name: "Wohin?" });
    await panel.getByRole("searchbox").fill("zimmer");
    await panel.getByRole("searchbox").press("Enter");
    await expect(page).toHaveURL(PAGE);
    await expect(page.locator("iframe")).toHaveAttribute("src", DEMO);
  });

  test("shows a still image when the 3D view cannot load", async ({ page }) => {
    await block3d(page);
    await page.goto(DEMO);
    await expect(page).toHaveTitle("Zimmer 3D");
    await expect(page.getByRole("img", { name: /Mein Zimmer/ })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Standbild");
  });
});
