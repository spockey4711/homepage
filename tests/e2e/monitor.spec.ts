import { expect, test, type Locator, type Page } from "@playwright/test";

// The load bars in the system monitor: a track you can see, filled as far as the load
// says. Measured in pixels, because the fill is a gradient stop, not an element. A
// table that starves the bar column once shrank every track to a dot.

type Rgb = [number, number, number];

/** The middle row of an element's rendering, in CSS pixels. */
async function middleRow(page: Page, el: Locator): Promise<Rgb[]> {
  const png = (await el.screenshot({ scale: "css" })).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const y = Math.floor(img.height / 2);
    const [...data] = ctx.getImageData(0, y, img.width, 1).data;
    const row: [number, number, number][] = [];
    for (let i = 0; i + 2 < data.length; i += 4) {
      const [r = 0, g = 0, b = 0] = data.slice(i, i + 3);
      row.push([r, g, b]);
    }
    return row;
  }, png);
}

/**
 * The rendered fill colour: the bar painted over in --graph for a moment, so the probe
 * sits in the same glass and stacking context as the fill.
 */
async function graphColour(page: Page, bar: Locator): Promise<Rgb> {
  const original = await bar.evaluate((el: HTMLElement) => {
    const before = el.style.getPropertyValue("--v");
    el.style.setProperty("--v", "1");
    return before;
  });
  const row = await middleRow(page, bar);
  await bar.evaluate(
    (el: HTMLElement, v) => el.style.setProperty("--v", v),
    original,
  );
  const colour = row[Math.floor(row.length / 2)];
  if (!colour) throw new Error("the bar rendered no pixels");
  return colour;
}

/** Share of the track that shows the fill colour. */
async function fillShare(page: Page, bar: Locator): Promise<number> {
  const fill = await graphColour(page, bar);
  const row = await middleRow(page, bar);
  const filled = row.filter(
    (px) => Math.hypot(px[0] - fill[0], px[1] - fill[1], px[2] - fill[2]) < 40,
  ).length;
  return filled / row.length;
}

async function expectBars(
  page: Page,
  rows: Locator,
  pctOf: (row: Locator) => Locator,
  label: string,
) {
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const bar = row.locator(".bar");
    // Clear of the mobile pill floating over the page bottom.
    await bar.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    // Waits for the streamed numbers: the placeholder reads "-- %" (docs/adr/0006).
    await expect(pctOf(row)).toHaveText(/^\d+ %$/);
    const text = (await pctOf(row).innerText()).trim();
    const load = Number.parseInt(text, 10) / 100;
    const box = (await bar.boundingBox())!;
    const where = `${label}, row ${i + 1} (${text})`;
    expect(box.width, `${where}: track width`).toBeGreaterThanOrEqual(40);
    expect(box.height, `${where}: track height`).toBeGreaterThanOrEqual(6);
    const share = await fillShare(page, bar);
    expect(share, `${where}: fill share`).toBeGreaterThan(load - 0.08);
    expect(share, `${where}: fill share`).toBeLessThan(load + 0.08);
  }
}

test.describe("system monitor load bars", { tag: "@layout" }, () => {
  test("desktop: every bar is a visible track, filled to its load", async ({
    page,
  }) => {
    test.skip(
      test.info().project.metadata.shell !== "desktop",
      "desktop shell only",
    );
    // Six page loads with a screenshot per bar: well past the default timeout.
    test.slow();
    const sizes =
      test.info().project.name === "desktop"
        ? [
            { width: 1440, height: 900 },
            { width: 1200, height: 900 },
            { width: 1024, height: 700 },
          ]
        : [page.viewportSize()!];
    for (const zeit of ["12:00", "22:30"]) {
      for (const size of sizes) {
        await page.setViewportSize(size);
        await page.goto(`/?zeit=${zeit}`);
        const monitor = page.locator('[data-win="monitor"]');
        await expect(monitor).toBeVisible();
        const rows = monitor.locator(".procs tbody tr");
        const label = `${size.width} x ${size.height} at ${zeit}`;
        await expectBars(page, rows, (row) => row.locator(".pct"), label);

        // The names keep their distance from the bars, and the percentages and the
        // status column each end in one line.
        const edges = await rows.evaluateAll((trs) =>
          trs.map((tr) => {
            const name = document.createRange();
            name.selectNodeContents(tr.querySelector("th")!);
            const right = (s: string) =>
              tr.querySelector(s)!.getBoundingClientRect().right;
            const status = document.createRange();
            status.selectNodeContents(tr.querySelector(".st")!);
            return {
              stLines: new Set(
                [...status.getClientRects()].map((r) => Math.round(r.top)),
              ).size,
              gap:
                tr.querySelector(".bar")!.getBoundingClientRect().left -
                name.getBoundingClientRect().right,
              pct: right(".pct"),
              st: right(".st"),
              window: tr.closest(".win")!.getBoundingClientRect().right,
            };
          }),
        );
        // The status follows the shown load: "pausiert" at 0 %, "läuft" otherwise.
        const statuses = await rows.evaluateAll((trs) =>
          trs.map((tr) => ({
            pct: tr.querySelector(".pct")!.textContent!.trim(),
            st: tr.querySelector(".st")!.textContent!.trim(),
          })),
        );
        for (const s of statuses) {
          expect(s.st, `${label}, ${s.pct}`).toBe(
            s.pct === "0 %" ? "pausiert" : "läuft",
          );
        }

        const [first] = edges;
        if (!first) throw new Error(`${label}: no rows`);
        for (const e of edges) {
          expect(e.gap, label).toBeGreaterThanOrEqual(8);
          expect(Math.abs(e.pct - first.pct), label).toBeLessThan(1);
          expect(Math.abs(e.st - first.st), label).toBeLessThan(1);
          expect(e.st, label).toBeLessThan(e.window);
          expect(e.stLines, `${label}: status lines`).toBe(1);
        }
      }
    }
  });

  test("mobile: the unfolded monitor shows filled tracks", async ({ page }) => {
    test.skip(
      test.info().project.metadata.shell !== "mobile",
      "mobile shell only",
    );
    for (const zeit of ["12:00", "22:30"]) {
      await page.goto(`/?zeit=${zeit}`);
      const monitor = page.locator("#ueber .mon-mini");
      const line = monitor.locator("summary");
      await line.evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await line.click();
      const rows = monitor.locator(".mon-mini-list li");
      await expect(rows.first()).toBeVisible();
      await expectBars(
        page,
        rows,
        (row) => row.locator(".mon-mini-pct"),
        `mobile at ${zeit}`,
      );
    }
  });
});
