import { test, type Browser, type Page } from "@playwright/test";

/** A page of the current project, with or without script (docs/adr/0010). */
export async function openPage(
  browser: Browser,
  path: string,
  javaScriptEnabled: boolean,
) {
  const context = await browser.newContext({
    ...test.info().project.use,
    javaScriptEnabled,
  });
  const page = await context.newPage();
  await page.goto(path);
  return { context, page };
}

/**
 * Visible controls that only script can make act: buttons (a submit button of a form
 * with an action works on its own), tabs and links without a target. Without script
 * every one of them is dead, so ADR 0010 hides it or turns it into a link.
 */
export function deadControls(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>(
      'button, [role="button"], [role="tab"], a:not([href])',
    );
    for (const el of controls) {
      if (el.matches('form[action] [type="submit"]')) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const name = el.getAttribute("aria-label") ?? el.textContent ?? "";
      found.push(`${el.className || el.tagName}: ${name.trim().slice(0, 40)}`);
    }
    return found;
  });
}

/** The training holes of a shell (docs/adr/0006): none of them can fill without script. */
export function trainingBoxes(page: Page, shell: "desktop" | "mobile") {
  return shell === "desktop"
    ? [page.locator(".menubar .mb-load"), page.locator('[data-win="monitor"]')]
    : [page.locator(".mon-mini")];
}
