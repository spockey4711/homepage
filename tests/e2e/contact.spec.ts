import { expect, test } from "@playwright/test";

import { contact } from "@/config/site";

// The contact rows on every viewport: each link stays on one line and inside its row,
// from the phone to the narrow contact window on the desktop.

test.describe("contact rows", { tag: "@layout" }, () => {
  test("every link fits its row on one line", async ({ page }) => {
    await page.goto("/");
    const linkedin = page
      .locator("#kontakt .contact")
      .getByRole("link", { name: contact.linkedin.ariaLabel });
    await expect(linkedin).toHaveText(contact.linkedin.text);
    await expect(linkedin).toHaveAttribute("href", contact.linkedin.href);

    const rows = await page.locator("#kontakt .contact a").evaluateAll((els) =>
      els.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = new Set(
          Array.from(range.getClientRects(), (r) => Math.round(r.top)),
        ).size;
        const row = el.closest("li")!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return {
          text: el.textContent,
          lines,
          inside: box.right <= row.right + 0.5,
        };
      }),
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows)
      expect(r, r.text ?? "").toMatchObject({ lines: 1, inside: true });
  });
});
