import { expect, test, type Page } from "@playwright/test";

import { homeTitle, osLabel } from "@/config/site";
import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

import { axe, violations } from "../support/axe";

// The blog (docs/adr/0009): a window over the desktop when opened from the OS, its own
// server-rendered pages at /blog and /blog/<slug>, an Atom feed, side notes, drafts
// reachable but listed nowhere.

const SAMPLE = "/blog/erster-text";
const FIXTURE = "/blog/typografie";

const blogTitle = `Blog · ${osLabel}`;

const isDesktop = () => test.info().project.metadata.shell === "desktop";

function minuteIn(phase: Phase): string {
  const sun = cologneClock.sunTimes(cologneClock.cologneDay(new Date()));
  const min = {
    dawn: sun.rise + 10,
    day: 12 * 60,
    dusk: sun.set,
    night: 23 * 60,
  }[phase];
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

async function openBlog(page: Page) {
  if (isDesktop()) {
    await page
      .getByRole("list", { name: "Schnellzugriff" })
      .getByRole("link", { name: "Blog" })
      .click();
  } else {
    await page
      .getByRole("button", { name: /^ywOS, Wohin\? Aktuell: / })
      .click();
    await page.locator("#wohin").getByRole("link", { name: /Blog/ }).click();
  }
  const win = page.getByRole("dialog", { name: "Blog" });
  await expect(win).toBeVisible();
  return win;
}

test.describe("blog window", () => {
  // Nothing is published yet, so the list is empty. Once the first post is out, test
  // here again that a click on it opens the post in the window.
  test("opens from the OS, shows the empty list and closes back to the desktop", async ({
    page,
  }) => {
    await page.goto("/");
    const win = await openBlog(page);
    await expect(page).toHaveURL(/\/blog$/);
    await expect(
      win.getByRole("heading", { name: "Blog", level: 2 }),
    ).toBeFocused();
    await expect(page.getByTestId("space-label")).toHaveText("Blog");
    // Drafts never appear in the list.
    await expect(win.locator(".blog-item")).toHaveCount(0);
    await expect(win.getByText("Noch keine Texte.")).toBeVisible();
    await expect(win.getByText("Typografie-Testseite")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("dialog", { name: "Blog" })).toHaveCount(0);
  });

  test("sets the document title of the page while open, the desktop's after closing", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(homeTitle);
    const win = await openBlog(page);
    await expect(page).toHaveTitle(blogTitle);

    await page.goBack();
    await expect(win).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(homeTitle);
  });

  test("the page has the same document title on direct visit", async ({
    page,
  }) => {
    await page.goto("/blog");
    await expect(page).toHaveTitle(blogTitle);
  });

  test("passes axe", async ({ page }) => {
    await page.goto("/");
    await openBlog(page);
    expect(await violations(axe(page).include(".fwin-blog"))).toEqual([]);
  });
});

test.describe("blog pages", () => {
  test("list page: h1, no drafts listed, feed link", async ({ page }) => {
    await page.goto("/blog");
    await expect(
      page.getByRole("heading", { name: "Blog", level: 1 }),
    ).toBeVisible();
    await expect(page.locator(".blog-item")).toHaveCount(0);
    await expect(page.getByText("Noch keine Texte.")).toBeVisible();
    await expect(
      page.locator('link[rel="alternate"][type="application/atom+xml"]'),
    ).toHaveAttribute("href", /\/blog\/feed\.xml$/);
    expect(await violations(axe(page).include("#main"))).toEqual([]);
  });

  test("a draft post page is server-rendered with its metadata, not indexed", async ({
    page,
  }) => {
    await page.goto(SAMPLE);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
      "content",
      "article",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new RegExp(`${SAMPLE}/opengraph-image`),
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });

  test("the draft fixture renders every element and is not indexed", async ({
    page,
  }) => {
    await page.goto(FIXTURE);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator(".post-draft")).toHaveText("Entwurf");
    const prose = page.locator(".post-prose");
    for (const sel of [
      "h2",
      "h3",
      "ul ul",
      "ol",
      "blockquote",
      "figure figcaption",
      "table",
      "hr",
      "del",
      "em",
      ".code pre .hljs-keyword",
    ])
      await expect(prose.locator(sel).first(), sel).toBeVisible();
    // Footnotes are side notes next to their paragraph; GFM's list is gone.
    await expect(prose.locator(".sn")).toHaveCount(3);
    await expect(page.locator("[data-footnotes]")).toHaveCount(0);
    await prose.locator(".sn-ref").first().click();
    await expect(page).toHaveURL(/#sn-1$/);
    await expect(page.locator("#sn-1")).toBeInViewport();
  });

  test("side notes sit in the margin on wide windows, under the paragraph on narrow ones", async ({
    page,
  }) => {
    await page.goto(FIXTURE);
    const para = page.locator(".sn-group > p").first();
    const note = page.locator("#sn-1");
    const p = (await para.boundingBox())!;
    const n = (await note.boundingBox())!;
    if (isDesktop()) {
      expect(n.x).toBeGreaterThan(p.x + p.width);
      expect(Math.abs(n.y - p.y)).toBeLessThan(12);
    } else {
      expect(n.y).toBeGreaterThan(p.y + p.height);
    }
  });

  test("the fixture passes axe, AA contrast in every phase", async ({
    page,
  }) => {
    test.slow();
    await page.goto(FIXTURE);
    expect(await violations(axe(page).include("#main"))).toEqual([]);
    for (const phase of ["dawn", "dusk", "night"] as const) {
      await page.goto(`${FIXTURE}?zeit=${minuteIn(phase)}`);
      await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
      // The page itself; the shell's chrome has its own contrast tests.
      const result = await axe(page)
        .include("#main")
        .withRules(["color-contrast"])
        .analyze();
      expect(
        result.violations.flatMap((v) =>
          v.nodes.map((n) => n.target.join(" ")),
        ),
        phase,
      ).toEqual([]);
    }
  });
});

test.describe("feed and sitemap", () => {
  test.beforeEach(() => {
    test.skip(!isDesktop(), "no shell involved");
  });

  test("the Atom feed lists published posts only", async ({ request }) => {
    const res = await request.get("/blog/feed.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/atom+xml");
    const xml = await res.text();
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom"');
    expect(xml).not.toContain("erster-text");
    expect(xml).not.toContain("typografie");
  });

  test("the sitemap has the blog and its posts, no drafts", async ({
    request,
  }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toMatch(/\/blog<\/loc>/);
    expect(xml).not.toContain("erster-text");
    expect(xml).not.toContain("typografie");
  });

  test("every post has a share image", async ({ request }) => {
    const html = await (await request.get(SAMPLE)).text();
    const image = html.match(
      /<meta property="og:image" content="https:\/\/[^/"]+([^"]*)"/,
    )?.[1];
    expect(image).toMatch(
      new RegExp(`^${SAMPLE}/opengraph-image/[0-9a-f]{16}$`),
    );
    const res = await request.get(image ?? "");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/jpeg");
  });
});
