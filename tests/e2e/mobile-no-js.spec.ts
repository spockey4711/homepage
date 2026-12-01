import { expect, test } from "@playwright/test";

import { deadControls, openPage, trainingBoxes } from "../support/no-js";
import { PAGES } from "../support/pages";

// The phone without JavaScript (docs/QUALITAET.md, B2, docs/adr/0010): what cannot act
// without script steps aside or is a link. The pill and the folder lists have their own
// checks in mobile-nav.spec.ts and mobile-files.spec.ts.

test.beforeEach(() => {
  test.skip(
    test.info().project.metadata.shell !== "mobile",
    "mobile shell only",
  );
});

test("leaves no dead control on any page", async ({ browser }) => {
  const { context, page } = await openPage(browser, "/", false);
  const dead: string[] = [];
  for (const path of ["/", ...PAGES]) {
    await page.goto(path);
    for (const control of await deadControls(page))
      dead.push(`${path} ${control}`);
  }
  expect(dead).toEqual([]);
  await context.close();
});

test("shows the training boxes only with script", async ({ browser }) => {
  // Without script the numbers never stream in (docs/adr/0006): no "--" for good.
  const off = await openPage(browser, "/", false);
  // The streamed readout waits unused in a hidden segment at the end of the document.
  for (const box of trainingBoxes(off.page, "mobile"))
    await expect(box.filter({ visible: true })).toHaveCount(0);
  await off.context.close();

  const on = await openPage(browser, "/", true);
  for (const box of trainingBoxes(on.page, "mobile")) {
    await box.scrollIntoViewIfNeeded();
    await expect(box).toBeVisible();
    await expect(box).not.toHaveClass(/mon-wait/);
  }
  await on.context.close();
});
