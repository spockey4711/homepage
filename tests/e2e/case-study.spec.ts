import { expect, test, type Locator, type Page } from "@playwright/test";

import { homeTitle } from "@/config/site";

// A case study as a window over the OS and as its own page (docs/adr/0001) looks and
// reads the same (QUALITAET.md K1, U7): same bar, same title, same heading outline below
// it, same document title, and the window announces itself by the project's name.

const slug = "fuelivo";
const name = "Fuelivo";
const caseTitle = /^Fuelivo, Case Study · /;

async function openWindow(page: Page): Promise<Locator> {
  await page.goto("/");
  const link = page
    .locator(`[data-win="${slug}"]`)
    .getByRole("link", { name: /Case Study/ });
  await link.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/projekte/${slug}$`));
  const win = page.getByRole("dialog", { name });
  await expect(win).toBeVisible();
  // Measured once it has grown to its size.
  await expect(win).not.toHaveAttribute("data-opening");
  return win;
}

/** What a reader sees of a case study, independent of where it is rendered. */
function anatomy(root: Locator) {
  return root.evaluate((el) => {
    const title = el.querySelector<HTMLElement>(".cs-title")!;
    const base = Number(title.tagName[1]);
    const box = el.getBoundingClientRect();
    return {
      bar: el.querySelector(".win-title")?.textContent,
      meta: el.querySelector(".win-meta")?.textContent,
      title: title.textContent,
      titleSize: getComputedStyle(title).fontSize,
      // Ranks relative to the title: the outline below it, not its absolute level.
      outline: [
        ...el.querySelectorAll<HTMLElement>(".cs-body :is(h2,h3,h4,h5)"),
      ]
        .slice(0, 6)
        .map((h) => `${Number(h.tagName[1]) - base}:${h.textContent}`),
      width: Math.round(box.width),
      inset: Math.round(title.getBoundingClientRect().left - box.left),
    };
  });
}

test.describe("case study window and page", { tag: "@layout" }, () => {
  test("the window shows what the page shows", async ({ page }) => {
    const win = await openWindow(page);
    const inWindow = await anatomy(win);

    await page.goto(`/projekte/${slug}`);
    const article = page.locator("article.case-win");
    await expect(article).toBeVisible();
    const onPage = await anatomy(article);

    expect(inWindow).toEqual(onPage);
    expect(onPage).toMatchObject({ bar: "Case Study", title: name });
  });

  test("the window sets the document title and names itself", async ({
    page,
  }) => {
    const win = await openWindow(page);
    await expect(page).toHaveTitle(caseTitle);

    // Screen readers: the dialog is named after the project, and focus starts on its
    // title, one rank below the bar ("Case Study", h2).
    const title = win.getByRole("heading", { level: 3, name });
    await expect(title).toBeFocused();
    await expect(win).toHaveAttribute(
      "aria-labelledby",
      (await title.getAttribute("id"))!,
    );
    await expect(
      win.getByRole("heading", { level: 2, name: "Case Study" }),
    ).toBeAttached();
    await expect(
      win.getByRole("heading", { level: 4, name: "Problem" }),
    ).toBeAttached();

    // Closing restores the desktop's title.
    await page.goBack();
    await expect(win).toHaveCount(0);
    await expect(page).toHaveTitle(homeTitle);
  });

  test("the page has the same document title on direct visit", async ({
    page,
  }) => {
    await page.goto(`/projekte/${slug}`);
    await expect(page).toHaveTitle(caseTitle);
    await expect(
      page.getByRole("article", { name }).getByRole("heading", {
        level: 1,
        name,
      }),
    ).toBeVisible();
  });
});
