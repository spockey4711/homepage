import { expect, test, type Page } from "@playwright/test";

// No empty targets (docs/QUALITAET.md, U4 and X4): a crawl over every page linked from
// /, on the desktop and the mobile shell. Every linked page answers 200, starts with
// its h1 and has content; no link is empty or points nowhere; nothing linked is an
// empty list or shows one of Yannik's "[...]" placeholders.
//
// Known findings are listed below with their Plane item instead of being hidden: the
// crawl annotates them on every run and fails on any new one, and a test.fixme per
// finding turns strict once the item is done.

/** Pages that still show a placeholder, with the item that tracks the text. */
const KNOWN_PLACEHOLDERS: Record<string, string> = {};

/** Linked pages that are an empty list, with the item that tracks them. */
const KNOWN_EMPTY: Record<string, string> = {
  "/blog": "HOME-58",
};

/** Static builds served as they are (public/), not pages of the OS. */
const isStaticBuild = (path: string) => /\.html?$/.test(path);

interface Seen {
  path: string;
  status: number;
  h1: string[];
  /** The first h1 sits above every h2 on screen. */
  h1First: boolean;
  /** Characters of visible text in the main content, plus media elements. */
  text: number;
  media: number;
  placeholders: string[];
  empty: boolean;
  badLinks: string[];
  ids: string[];
  links: string[];
}

async function inspect(page: Page, path: string): Promise<Seen> {
  const res = await page.goto(path);
  // The training numbers stream in after the shell (docs/adr/0006).
  await page.waitForLoadState("load");
  const data = await page.evaluate(() => {
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.visibility !== "hidden" &&
        !el.closest("[inert], [hidden]")
      );
    };
    const main = document.querySelector("main") ?? document.body;
    const h1s = [...document.querySelectorAll("h1")].filter(shown);
    const h2s = [...main.querySelectorAll("h2")].filter(shown);
    const top = (el: Element) => el.getBoundingClientRect().top;
    // The h1's own document: on the desktop, windows sit side by side.
    const h1Box = h1s[0]?.closest("article, section, [role=dialog], main");
    const name = (a: HTMLAnchorElement) => {
      const byIds = (a.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join("");
      const alts = [...a.querySelectorAll("img[alt], svg title")]
        .map((e) => e.getAttribute("alt") ?? e.textContent ?? "")
        .join("");
      return [
        a.getAttribute("aria-label"),
        byIds,
        a.textContent,
        alts,
        a.getAttribute("title"),
      ]
        .join("")
        .trim();
    };
    const badLinks = [...document.querySelectorAll("a")].flatMap((a) => {
      const href = a.getAttribute("href");
      const label = (a.textContent ?? "").trim().slice(0, 40);
      if (href === null) return [`no href: "${label}"`];
      if (href.trim() === "" || href === "#")
        return [`href="${href}": "${label}"`];
      if (/^javascript:/i.test(href)) return [`javascript link: "${label}"`];
      if (!name(a)) return [`no name: ${href}`];
      return [];
    });
    // Placeholders: marked ones (.ph) and any visible "[...]" in the text.
    const marked = [...document.querySelectorAll(".ph")]
      .filter(shown)
      .map((e) => (e.textContent ?? "").trim());
    const inText = (
      document.body.innerText.match(/\[[^\]\n]{2,}\]/g) ?? []
    ).filter((t) => !marked.includes(t));
    return {
      h1: h1s.map((h) => (h.textContent ?? "").trim()),
      h1First:
        h1s.length > 0 &&
        h2s
          .filter((h) => h1Box?.contains(h))
          .every((h) => top(h) >= top(h1s[0]!)),
      text: (main as HTMLElement).innerText.trim().length,
      media: main.querySelectorAll(
        "img, picture, canvas, iframe, video, svg image",
      ).length,
      placeholders: [...marked, ...inText],
      empty: [...document.querySelectorAll("[data-empty]")].some(shown),
      badLinks,
      ids: [...document.querySelectorAll("[id]")].map((e) => e.id),
      links: [...document.querySelectorAll("a[href]")].map(
        (a) => (a as HTMLAnchorElement).href,
      ),
    };
  });
  return { path, status: res?.status() ?? 0, ...data };
}

/** Every page reachable from / by links, breadth first; files apart. */
async function crawl(page: Page) {
  const pages = new Map<string, Seen>();
  const files = new Set<string>();
  const fragments = new Set<string>();
  const queue = ["/"];
  const queued = new Set(queue);
  let origin = "";
  while (queue.length > 0) {
    const path = queue.shift()!;
    const seen = await inspect(page, path);
    origin ||= new URL(page.url()).origin;
    pages.set(path, seen);
    for (const href of seen.links) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      const target = url.pathname + url.search;
      if (url.hash.length > 1) fragments.add(`${target}${url.hash}`);
      if (FILE.test(url.pathname)) {
        files.add(url.pathname);
        continue;
      }
      if (!queued.has(target)) {
        queued.add(target);
        queue.push(target);
      }
    }
  }
  return { pages, files, fragments };
}

const FILE = /\.(pdf|xml|txt|json|png|jpe?g|svg|webp|webmanifest)$/;

test.describe("linked pages", { tag: "@browsers" }, () => {
  test("every page and file linked from / is there, has content and leads somewhere", async ({
    page,
    request,
  }) => {
    // One crawl over every linked page; soft checks report all findings at once.
    test.setTimeout(180_000);
    const { pages, files, fragments } = await crawl(page);
    expect(pages.size).toBeGreaterThan(10);

    for (const seen of pages.values()) {
      // 200, an h1 on top and content (X4, X1). Firefox revalidates a file it loaded
      // before (the demo build, framed on its page) and reports the server's 304:
      // the file is there all the same.
      expect.soft([200, 304], `${seen.path}: status`).toContain(seen.status);
      if (isStaticBuild(seen.path)) {
        expect
          .soft(seen.text + seen.media, `${seen.path}: content`)
          .toBeGreaterThan(0);
      } else {
        expect.soft(seen.h1.length, `${seen.path}: one visible h1`).toBe(1);
        expect.soft(seen.h1[0] ?? "", `${seen.path}: h1 text`).not.toBe("");
        expect
          .soft(seen.h1First, `${seen.path}: the h1 comes before every h2`)
          .toBe(true);
        expect
          .soft(seen.text >= 80 || seen.media > 0, `${seen.path}: content`)
          .toBe(true);
      }

      // No empty links, none to "#".
      expect.soft(seen.badLinks, `${seen.path}: links`).toEqual([]);

      // Placeholders and empty lists (U4): known ones are reported, new ones fail.
      if (seen.placeholders.length > 0) {
        test.info().annotations.push({
          type: "placeholder",
          description: `${seen.path}: ${seen.placeholders.join(", ")} (${KNOWN_PLACEHOLDERS[seen.path] ?? "new"})`,
        });
      }
      if (seen.empty) {
        test.info().annotations.push({
          type: "empty list",
          description: `${seen.path} (${KNOWN_EMPTY[seen.path] ?? "new"})`,
        });
      }
      if (!(seen.path in KNOWN_PLACEHOLDERS)) {
        expect
          .soft(seen.placeholders, `${seen.path}: placeholders`)
          .toEqual([]);
      }
      if (!(seen.path in KNOWN_EMPTY)) {
        expect.soft(seen.empty, `${seen.path}: an empty list`).toBe(false);
      }
    }

    // A known finding that is no longer linked: drop it here and its fixme below.
    for (const path of [
      ...Object.keys(KNOWN_PLACEHOLDERS),
      ...Object.keys(KNOWN_EMPTY),
    ]) {
      expect.soft(pages.has(path), `${path}: still linked`).toBe(true);
    }

    // In-page and deep links land on an element that exists.
    for (const fragment of fragments) {
      const [path, id] = fragment.split("#") as [string, string];
      const target = pages.get(path);
      expect
        .soft(
          target?.ids.includes(decodeURIComponent(id)),
          `${fragment}: target exists`,
        )
        .toBe(true);
    }

    // Linked files: the CVs, the feed.
    expect(files.size).toBeGreaterThan(0);
    for (const file of files) {
      const res = await request.get(file);
      expect.soft(res.status(), `${file}: status`).toBe(200);
      expect
        .soft((await res.body()).length, `${file}: size`)
        .toBeGreaterThan(0);
    }
  });

  for (const [path, item] of Object.entries(KNOWN_PLACEHOLDERS)) {
    test(`${path} shows no placeholder (${item})`, async ({ page }) => {
      test.fixme(true, `${item}: the placeholder needs its text`);
      expect((await inspect(page, path)).placeholders).toEqual([]);
    });
  }

  for (const [path, item] of Object.entries(KNOWN_EMPTY)) {
    test(`${path} is linked only with content (${item})`, async ({ page }) => {
      test.fixme(true, `${item}: hide the empty blog until its first text`);
      expect((await inspect(page, path)).empty).toBe(false);
    });
  }
});
