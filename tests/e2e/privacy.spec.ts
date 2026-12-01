import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { readdirSync } from "node:fs";

import { site } from "@/config/site";
import { DEMO_IDS, demoPage } from "@/content/demos";
import { ZEIT_IDS, zeitHref } from "@/content/zeitmaschine";

// QUALITAET.md B3 on every route and in every window: no cookies, nothing in web storage
// beyond what the Datenschutzerklärung declares (src/content/legal.ts, "Cookies und
// lokale Speicherung"), no request to a host other than the site itself, and Impressum
// and Datenschutz one click away.
//
// What the site may store, all declared there:
// - /2001 keeps "ew-fx" (effects on or off) and "ew-gb" (the visitor's own guestbook
//   entries) in localStorage, only when the visitor uses them. They never leave the
//   browser.
// - Nothing else: no cookie, no sessionStorage, no visit flags. The role (`/?als=`) and
//   the day phase live in the URL and in memory only.
//
// Hosts: only the site's own origin. The one declared exception is the self-hosted,
// cookieless Umami ("Webanalyse mit Umami"), which loads only when NEXT_PUBLIC_UMAMI_SRC
// is set at build time and must live on a subdomain of the site's own domain.

const STORAGE_2001 = ["ew-fx", "ew-gb"];

// The case studies, one MDX file each (src/content/projects.ts imports images,
// which Playwright cannot load).
const caseStudies = readdirSync("content/projekte")
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.replace(/\.mdx$/, ""));

/** Origins the browser may contact besides the site itself. */
function declaredOrigins(): string[] {
  const umami = process.env.NEXT_PUBLIC_UMAMI_SRC?.trim();
  if (!umami) return [];
  const { hostname, origin } = new URL(umami);
  const own = new URL(site.url).hostname;
  // "selbst gehostet auf meinem eigenen Server": a subdomain of the site's own domain.
  expect(hostname.endsWith(`.${own}`), umami).toBe(true);
  return [origin];
}

interface Traffic {
  foreign: string[];
  /** Requests per URL without its query, to catch request loops. */
  perUrl: Map<string, number>;
}

/** Records every request of every page and frame in the context. */
function watch(context: BrowserContext, baseURL: string): Traffic {
  const allowed = new Set([new URL(baseURL).origin, ...declaredOrigins()]);
  const traffic: Traffic = { foreign: [], perUrl: new Map() };
  const record = (raw: string) => {
    const url = new URL(raw);
    if (url.protocol === "data:" || url.protocol === "blob:") return;
    if (!allowed.has(url.origin)) traffic.foreign.push(raw);
    const key = url.origin + url.pathname;
    traffic.perUrl.set(key, (traffic.perUrl.get(key) ?? 0) + 1);
  };
  context.on("request", (r) => record(r.url()));
  context.on("page", (p) => p.on("websocket", (ws) => record(ws.url())));
  return traffic;
}

async function expectClean(
  page: Page,
  context: BrowserContext,
  traffic: Traffic,
  storage: readonly string[] = [],
) {
  expect(traffic.foreign, "requests to other hosts").toEqual([]);
  const loops = [...traffic.perUrl].filter(([, n]) => n > 20);
  expect(loops, "the same URL requested over and over").toEqual([]);
  expect(await context.cookies(), "cookies").toEqual([]);
  const kept = await page.evaluate(() => ({
    local: Object.keys(localStorage).sort(),
    session: Object.keys(sessionStorage).sort(),
  }));
  expect(kept.session, "sessionStorage").toEqual([]);
  for (const key of kept.local)
    expect(storage, `undeclared localStorage key "${key}"`).toContain(key);
}

/**
 * Both legal links are visible, uncovered and lead to their pages with one click.
 * `scope` is where they have to be: an open modal overlay makes the rest inert.
 */
async function expectLegalInOneClick(page: Page, scope: Page | Locator = page) {
  for (const [name, href] of [
    ["Impressum", "/impressum"],
    ["Datenschutz", "/datenschutz"],
  ] as const) {
    const link = scope
      .getByRole("link", { name, exact: true })
      .filter({ visible: true })
      .first();
    await expect(link, name).toHaveAttribute("href", href);
    // A trial click scrolls the link into view and fails if anything covers it.
    await link.click({ trial: true });
  }
}

/** A visitor looking around: down to the end of the page and back up. */
async function lookAround(page: Page) {
  await page.mouse.move(200, 200);
  await page.mouse.wheel(0, 20_000);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, -20_000);
  // Room for lazy images and link prefetches to start (and a loop to show).
  await page.waitForTimeout(1_200);
}

/** The 3D bundle renders in software WebGL; only its own test lets it run. */
async function block3d(page: Page) {
  await page.route("**/demos/*/assets/mount-*.js", (r) => r.abort());
}

interface Route {
  path: string;
  storage?: readonly string[];
}

const routes: Route[] = [
  { path: "/" },
  ...caseStudies.map((slug) => ({ path: `/projekte/${slug}` })),
  { path: "/blog" },
  { path: "/blog/erster-text" },
  ...ZEIT_IDS.map((id) => ({ path: zeitHref(id) })),
  // On the phone the footer steps aside; the line under the frame links both (HOME-142).
  ...DEMO_IDS.map((id) => ({ path: demoPage(id) })),
  { path: "/impressum" },
  { path: "/datenschutz" },
  { path: "/2001", storage: STORAGE_2001 },
  // Only Impressum and Datenschutz in its footer (HOME-141).
  { path: "/hallo" },
  { path: "/gibt-es-nicht" },
];

test.describe("privacy on every page", () => {
  test.skip(
    () => !["desktop", "mobile"].includes(test.info().project.name),
    "desktop and mobile only",
  );

  for (const { path, storage } of routes) {
    test(`${path}: no cookies, no undeclared storage, no other hosts`, async ({
      page,
      context,
      baseURL,
    }) => {
      const traffic = watch(context, baseURL!);
      await block3d(page);
      await page.goto(path);
      await lookAround(page);
      await expectClean(page, context, traffic, storage);
    });

    test(`${path}: Impressum and Datenschutz one click away`, async ({
      page,
    }) => {
      await block3d(page);
      await page.goto(path);
      await expectLegalInOneClick(page);
      await page
        .getByRole("link", { name: "Impressum", exact: true })
        .filter({ visible: true })
        .first()
        .click();
      await expect(
        page.getByRole("heading", { level: 1, name: "Impressum" }),
      ).toBeVisible();
    });
  }

  test("/2001 keeps only the declared keys, and only in this browser", async ({
    page,
    context,
    baseURL,
  }) => {
    const traffic = watch(context, baseURL!);
    await page.goto("/2001");
    const sent: string[] = [];
    context.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));

    await page.locator("[data-fx]").click();
    const form = page.locator("[data-gb]");
    await form.locator("#gb-name").fill("Testbesuch");
    await form.locator("#gb-msg").fill("Nur ein Test.");
    await form.locator("#gb-home").fill("https://example.org");
    await form.locator('[type="submit"]').click();
    await expect(page.locator("[data-gb-status]")).not.toBeEmpty();

    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    expect(keys).toEqual(STORAGE_2001);
    // "Diese Daten verlassen deinen Browser nie": no request carries the entry.
    expect(sent.filter((r) => r.includes("Testbesuch"))).toEqual([]);
    await expectClean(page, context, traffic, STORAGE_2001);
  });
});

interface State {
  name: string;
  shell: "desktop" | "mobile";
  open: (page: Page) => Promise<void>;
  /**
   * A modal overlay on the phone: the footer under it is inert, the line at its end
   * links both pages (HOME-144). The dialog's name.
   */
  modal?: string;
}

/** Taps the picture of a work card (it lies under the stretched case study link). */
async function tapCard(page: Page, slug: string) {
  const shot = page.locator(`[data-win="${slug}"] .shot`);
  await shot.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const box = (await shot.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

const states: State[] = [
  {
    name: "case study window",
    shell: "desktop",
    open: async (page) => {
      const link = page
        .locator('[data-win="fuelivo"]')
        .getByRole("link", { name: /Case Study/ });
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(page.getByRole("dialog", { name: "Fuelivo" })).toBeVisible();
    },
  },
  {
    name: "blog window",
    shell: "desktop",
    open: async (page) => {
      await page
        .getByRole("list", { name: "Schnellzugriff" })
        .getByRole("link", { name: "Blog" })
        .click();
      await expect(page.getByRole("dialog", { name: "Blog" })).toBeVisible();
    },
  },
  {
    name: "time machine window, through every version",
    shell: "desktop",
    open: async (page) => {
      await page
        .getByRole("button", { name: /^Zeitmaschine, \d+ Versionen/ })
        .click();
      const win = page.getByRole("dialog", { name: "Zeitmaschine" });
      await expect(win).toBeVisible();
      const marks = win
        .getByRole("navigation", { name: "Versionen" })
        .getByRole("button");
      for (let i = 0; i < ZEIT_IDS.length; i++) await marks.nth(i).click();
    },
  },
  {
    name: "trash",
    shell: "desktop",
    open: async (page) => {
      await page.getByRole("button", { name: /^Papierkorb, / }).click();
      await expect(
        page.getByRole("dialog", { name: "Papierkorb" }),
      ).toBeVisible();
    },
  },
  {
    name: "demo window",
    shell: "desktop",
    open: async (page) => {
      await page.getByRole("link", { name: "Zimmer 3D", exact: true }).click();
      await expect(
        page.getByRole("dialog", { name: "Zimmer 3D" }),
      ).toBeVisible();
    },
  },
  {
    name: "case study over the home page",
    shell: "mobile",
    modal: "Fuelivo",
    open: async (page) => {
      await tapCard(page, "fuelivo");
      await expect(page.getByRole("dialog", { name: "Fuelivo" })).toBeVisible();
    },
  },
  {
    name: "Wohin?",
    shell: "mobile",
    open: async (page) => {
      await page.getByRole("button", { name: /^ywOS, Wohin\?/ }).tap();
      await expect(page.getByRole("dialog", { name: "Wohin?" })).toBeVisible();
    },
  },
  {
    name: "trash sheet",
    shell: "mobile",
    modal: "Papierkorb",
    open: async (page) => {
      await page.getByRole("button", { name: /^Papierkorb, / }).tap();
      await expect(
        page.getByRole("dialog", { name: "Papierkorb" }),
      ).toBeVisible();
    },
  },
];

test.describe("privacy in every window and overlay", () => {
  for (const { name, shell, open, modal } of states) {
    test.describe(name, () => {
      test.beforeEach(async ({ page }) => {
        test.skip(test.info().project.name !== shell, `${shell} only`);
        await block3d(page);
      });

      test("no cookies, no undeclared storage, no other hosts", async ({
        page,
        context,
        baseURL,
      }) => {
        const traffic = watch(context, baseURL!);
        await page.goto("/");
        await open(page);
        await lookAround(page);
        await expectClean(page, context, traffic);
      });

      test("Impressum and Datenschutz one click away", async ({ page }) => {
        await page.goto("/");
        await open(page);
        await expectLegalInOneClick(
          page,
          modal ? page.getByRole("dialog", { name: modal }) : page,
        );
      });

      if (modal)
        test("Impressum leaves the overlay behind", async ({ page }) => {
          await page.goto("/");
          await open(page);
          const dialog = page.getByRole("dialog", { name: modal });
          await dialog
            .getByRole("link", { name: "Impressum", exact: true })
            .tap();
          await expect(
            page.getByRole("heading", { level: 1, name: "Impressum" }),
          ).toBeVisible();
          await expect(dialog).toBeHidden();
          // The page is unlocked again.
          await expect(page.locator("html")).not.toHaveClass(/has-modal/);
        });
    });
  }

  test("the 3D demo itself contacts no other host", async ({
    page,
    context,
    baseURL,
  }) => {
    test.skip(test.info().project.name !== "desktop", "desktop only");
    test.slow();
    const traffic = watch(context, baseURL!);
    await page.goto(`${demoPage(DEMO_IDS[0]!)}/index.html`);
    // The build's own boot state: "ready" once the scene runs, "static" without WebGL.
    // Software WebGL under a full parallel suite can take a while.
    await expect(page.locator("#sc-shell")).toHaveAttribute(
      "data-state",
      /^(ready|static)$/,
      { timeout: 75_000 },
    );
    await page.waitForTimeout(3_000);
    await expectClean(page, context, traffic);
  });
});
