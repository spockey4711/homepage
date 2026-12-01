import type { Page } from "@playwright/test";

/**
 * Puts the menu bar's training load back into its placeholder ("Last --"), the
 * Suspense fallback a visitor sees while the numbers stream in, or for good when the
 * source fails (src/components/os/MenuLoad.tsx). The live stream resolves too fast to
 * catch it, so this takes the fallback from the shipped HTML of `url` and swaps it in
 * for the live button. Same markup, same stylesheet: axe measures what ships.
 */
export async function showLoadPlaceholder(page: Page, url: string) {
  const shipped = await (await page.request.get(url)).text();
  await page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const wait = doc.querySelector(".menubar .mb-load-wait");
    const live = document.querySelector(".menubar .mb-load");
    if (!wait || !live)
      throw new Error("no load placeholder in the shipped HTML");
    live.replaceWith(document.importNode(wait, true));
  }, shipped);
}

/**
 * All three training holes in their placeholder at once: the menu bar's load, the
 * system monitor's readout and the compact monitor of the phone. Same swap as
 * `showLoadPlaceholder`: the fallbacks come from the shipped HTML of `url`, where they
 * stand in place (the streamed content follows hidden at the end of the document).
 */
export async function showTrainingPlaceholders(page: Page, url: string) {
  const shipped = await (await page.request.get(url)).text();
  await page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const holes = [
      [".menubar .mb-load", ".menubar .mb-load-wait"],
      [".mon-readout", ".mon-readout.mon-wait"],
      [".mon-mini", ".mon-mini.mon-wait"],
    ] as const;
    for (const [liveSelector, waitSelector] of holes) {
      const wait = doc.querySelector(waitSelector);
      const live = document.querySelector(liveSelector);
      if (!wait || !live)
        throw new Error(
          `no placeholder for ${liveSelector} in the shipped HTML`,
        );
      live.replaceWith(document.importNode(wait, true));
    }
  }, shipped);
}
