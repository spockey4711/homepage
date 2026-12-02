import { expect, test, type Page } from "@playwright/test";

// Forced colours (docs/QUALITAET.md, X7): Windows' contrast themes replace every colour
// with a few system colours, drop backgrounds images and box shadows and leave borders,
// outlines and SVG strokes. What a fill or shadow alone drew (a clay tile's glyph, the
// dock's dot, a switch's knob, a focus halo) vanishes unless it has a frame or a system
// colour of its own. Runs on the desktop and the phone shell.

test.use({ forcedColors: "active", reducedMotion: "reduce" });

const isDesktop = () => test.info().project.metadata.shell === "desktop";

async function open(page: Page, path = "/") {
  await page.goto(`${path}?zeit=12:00`);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Runs in the page: contrast of a CSS colour against the page's Canvas, the
 * background forced colours give the body.
 */
const CONTRAST = `
  window.contrastToCanvas = (color) => {
    const rgb = (c) => {
      const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return { l: [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), a };
    };
    const lum = ({ l: [r, g, b] }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const fg = rgb(color);
    if (fg.a === 0) return 1;
    const a = lum(fg);
    const b = lum(rgb(getComputedStyle(document.body).backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
`;

declare global {
  interface Window {
    contrastToCanvas: (color: string) => number;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(CONTRAST);
});

test("focus stays visible on every control", async ({ page }) => {
  await open(page);
  const missing: string[] = [];
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press("Tab");
    const step = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const w = window as Window & { tabStart?: Element };
      const again = w.tabStart === el;
      w.tabStart ??= el;
      // The ring may sit on the control, inside it or on a card around it
      // (a work card on the phone outlines itself when its link has focus).
      const ringed = (e: Element) => {
        const s = getComputedStyle(e);
        return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1;
      };
      const around: Element[] = [];
      for (
        let a = el.parentElement;
        a && a !== document.body;
        a = a.parentElement
      )
        around.push(a);
      const ok = [el, ...el.querySelectorAll("*"), ...around].some(ringed);
      const name =
        el.getAttribute("aria-label") ??
        (el.textContent ?? "").trim().slice(0, 40);
      return { again, ok, name: `${el.tagName.toLowerCase()} "${name}"` };
    });
    if (!step) continue;
    if (step.again) break;
    if (!step.ok) missing.push(step.name);
  }
  expect(missing).toEqual([]);
});

test("windows, bars, buttons and chips keep their frame", async ({ page }) => {
  await open(page);
  const frames = isDesktop()
    ? [".menubar", ".win", ".dock", ".btn", ".chip"]
    : [".pill", ".chip", ".win-proj"];
  const result = await page.evaluate((selectors) => {
    const missing: string[] = [];
    let checked = 0;
    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        if (!el.checkVisibility()) continue;
        checked++;
        const s = getComputedStyle(el);
        const framed = (["Top", "Right", "Bottom", "Left"] as const).some(
          (side) =>
            s.getPropertyValue(`border-${side.toLowerCase()}-style`) !==
              "none" &&
            parseFloat(
              s.getPropertyValue(`border-${side.toLowerCase()}-width`),
            ) >= 1 &&
            window.contrastToCanvas(
              s.getPropertyValue(`border-${side.toLowerCase()}-color`),
            ) >= 3,
        );
        if (!framed)
          missing.push(
            `${selector} "${(el.textContent ?? "").trim().slice(0, 30)}"`,
          );
      }
    }
    return { missing, checked };
  }, frames);
  expect(result.checked).toBeGreaterThan(3);
  expect(result.missing).toEqual([]);
});

test("icons keep their glyph", async ({ page }) => {
  await open(page);
  const faint = await page.evaluate(() => {
    const hits: string[] = [];
    const shapes = "path, circle, rect, line, polyline, polygon, ellipse";
    for (const svg of document.querySelectorAll(
      ".ico svg, .ico-s svg, .d-app svg",
    )) {
      if (!svg.checkVisibility()) continue;
      const strong = Array.from(svg.querySelectorAll(shapes)).some((shape) => {
        const s = getComputedStyle(shape);
        return [s.stroke, s.fill].some(
          (c) => c !== "none" && window.contrastToCanvas(c) >= 3,
        );
      });
      if (!strong) {
        const owner = svg.closest("a, button");
        hits.push((owner?.textContent ?? svg.outerHTML).trim().slice(0, 40));
      }
    }
    return hits;
  });
  expect(faint).toEqual([]);
});

test.describe("states", () => {
  test.beforeEach(() => {
    test.skip(!isDesktop(), "dock, Finder and system menu are the desktop's");
  });

  test("the dock marks the open space", async ({ page }) => {
    await open(page);
    const dot = () =>
      page.evaluate(() => {
        const app = document.querySelector('.d-app[aria-current="true"]');
        if (!app) return 0;
        const s = getComputedStyle(app, "::after");
        return Number(s.opacity) * window.contrastToCanvas(s.backgroundColor);
      });
    // The dot fades in once the dock knows the space in view.
    await expect.poll(dot).toBeGreaterThanOrEqual(3);
  });

  test("the Finder marks its chosen folder", async ({ page }) => {
    await open(page);
    const contrast = await page.evaluate(() => {
      const bg = (el: Element) => getComputedStyle(el).backgroundColor;
      return {
        pressed: window.contrastToCanvas(
          bg(document.querySelector('.f-btn[aria-pressed="true"]')!),
        ),
        other: window.contrastToCanvas(
          bg(document.querySelector('.f-btn[aria-pressed="false"]')!),
        ),
      };
    });
    expect(contrast.other).toBe(1);
    expect(contrast.pressed).toBeGreaterThanOrEqual(3);
  });

  test("switches and radios show their state", async ({ page }) => {
    await open(page);
    await page.locator('[data-shell="desktop"] .mb-logo').click();
    await page.getByRole("menuitem", { name: "Bedienungshilfen" }).click();
    const panel = page.getByRole("dialog", { name: "Bedienungshilfen" });
    await expect(panel).toBeVisible();
    const toggle = panel.getByRole("switch", { name: "Bewegung reduzieren" });
    // System preference "reduce" switches it on; take it off to compare both states.
    if (await toggle.isChecked()) await toggle.click();
    await panel.getByRole("switch", { name: "Größere Schrift" }).click();

    const look = await panel.evaluate((root) => {
      const parts = (el: Element) => {
        const box = getComputedStyle(el);
        const knob = getComputedStyle(el, "::before");
        return {
          frame: window.contrastToCanvas(box.borderTopColor),
          fill: window.contrastToCanvas(box.backgroundColor),
          knob:
            knob.scale === "0"
              ? 1
              : window.contrastToCanvas(knob.backgroundColor),
          at: knob.translate,
        };
      };
      const q = (s: string) => root.querySelector(s)!;
      return {
        off: parts(q(".switch:not(:checked)")),
        on: parts(q(".switch:checked")),
        radioOff: parts(q(".a11y-radio input:not(:checked)")),
        radioOn: parts(q(".a11y-radio input:checked")),
      };
    });
    for (const state of Object.values(look)) {
      expect(state.frame, "a ring around every control").toBeGreaterThanOrEqual(
        3,
      );
    }
    expect(
      look.off.knob,
      "knob of a switch that is off",
    ).toBeGreaterThanOrEqual(3);
    expect(look.on.fill, "track of a switch that is on").toBeGreaterThanOrEqual(
      3,
    );
    expect(look.on.at).not.toBe(look.off.at);
    expect(
      look.radioOn.fill,
      "a chosen radio is filled",
    ).toBeGreaterThanOrEqual(3);
    expect(look.radioOff.fill).toBe(1);
  });
});

// HOME-146: what a fill alone drew (load bars, phase and live dots, folders) draws
// itself in system colours (docs/adr/0008, Nachtrag).
test("bars, dots and folders keep their shape", async ({ page }) => {
  await open(page);
  // The load streams in after the shell.
  if (isDesktop()) {
    await expect(page.locator(".mb-load:not(.mb-load-wait)")).toBeVisible();
  }
  const look = await page.evaluate((desktop) => {
    const system = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = name;
      document.body.append(probe);
      const rgb = getComputedStyle(probe).color;
      probe.remove();
      return rgb;
    };
    const canvasText = system("CanvasText");
    const shown = (s: string) =>
      Array.from(document.querySelectorAll(s)).filter((el) =>
        el.checkVisibility(),
      );
    const one = (s: string) => {
      const el = shown(s)[0];
      if (!el) throw new Error(`no ${s} in view`);
      return el;
    };
    const fill = (s: string, pseudo?: string) =>
      window.contrastToCanvas(getComputedStyle(one(s), pseudo).backgroundColor);
    const frame = (s: string, pseudo?: string) =>
      window.contrastToCanvas(getComputedStyle(one(s), pseudo).borderTopColor);
    const drawsIn = (s: string, color: string) =>
      shown(s).every((el) =>
        getComputedStyle(el).backgroundImage.includes(color),
      );
    if (!desktop) {
      return {
        "phase dot": fill(".here .phase-dot"),
        folder: frame(".fold-ico"),
        "folder tab": frame(".fold-ico", "::before"),
      };
    }
    return {
      "load bars": drawsIn(".procs .bar", canvasText) ? 21 : 1,
      "load bar track": frame(".procs .bar"),
      "menu bar load": drawsIn(
        ".mb-load:not(.mb-load-wait) .mini-bars i",
        canvasText,
      )
        ? 21
        : 1,
      "phase dot": fill(".menubar .phase-dot"),
      "live dot in the chip": fill(".chip-live", "::before"),
      "live dot in the Finder": fill(".f-live", "::before"),
      folder: frame(".f-gh .fold"),
      "folder tab": frame(".f-gh .fold", "::before"),
      "chosen folder":
        getComputedStyle(one('.f-btn[aria-pressed="true"] .fold'))
          .borderTopColor === system("HighlightText")
          ? 21
          : 1,
    };
  }, isDesktop());
  for (const [part, contrast] of Object.entries(look)) {
    expect(contrast, part).toBeGreaterThanOrEqual(3);
  }
});
