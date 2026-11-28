import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shouldBoot, type BootEnv } from "@/lib/boot/boot-screen";
import { bootScript } from "@/lib/boot/boot-script";

const FIRST_VISIT: BootEnv = {
  path: "/",
  search: "",
  navigationType: "navigate",
  referrer: "",
  origin: "https://yannikwuenker.de",
  mobile: true,
  reducedMotion: false,
  prerendering: false,
  webdriver: false,
};

describe("shouldBoot", () => {
  it("shows on a first mobile visit of the start page", () => {
    expect(shouldBoot(FIRST_VISIT)).toBe(true);
    expect(
      shouldBoot({ ...FIRST_VISIT, referrer: "https://www.google.com/" }),
    ).toBe(true);
  });

  it.each<[string, Partial<BootEnv>]>([
    ["deep link", { path: "/projekte/fuelivo" }],
    ["reload", { navigationType: "reload" }],
    ["back/forward", { navigationType: "back_forward" }],
    ["unknown navigation type", { navigationType: null }],
    ["referrer is the start page", { referrer: "https://yannikwuenker.de/" }],
    ["referrer is the bare origin", { referrer: "https://yannikwuenker.de" }],
    [
      "referrer is another page of the site",
      { referrer: "https://yannikwuenker.de/impressum" },
    ],
    ["desktop", { mobile: false }],
    ["reduced motion", { reducedMotion: true }],
    ["prerendering", { prerendering: true }],
    ["automated browser", { webdriver: true }],
    ["automated browser, other param", { webdriver: true, search: "?boot=0" }],
  ])("does not show: %s", (_, change) => {
    expect(shouldBoot({ ...FIRST_VISIT, ...change })).toBe(false);
  });

  it("a look-alike origin is not the same site", () => {
    expect(
      shouldBoot({
        ...FIRST_VISIT,
        referrer: "https://yannikwuenker.de.example.com/",
      }),
    ).toBe(true);
  });

  it("?boot=1 lets tests see it in an automated browser, but nothing else", () => {
    expect(
      shouldBoot({ ...FIRST_VISIT, webdriver: true, search: "?boot=1" }),
    ).toBe(true);
    expect(
      shouldBoot({
        ...FIRST_VISIT,
        webdriver: true,
        search: "?boot=1",
        navigationType: "reload",
      }),
    ).toBe(false);
    expect(
      shouldBoot({
        ...FIRST_VISIT,
        webdriver: true,
        search: "?boot=1",
        mobile: false,
      }),
    ).toBe(false);
  });
});

describe("boot script", () => {
  // The skipping tap schedules a 600 ms timer. On real timers it could fire after the
  // file's jsdom is gone ("removeEventListener is not defined"), so it runs here.
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    delete document.documentElement.dataset.boot;
    vi.unstubAllGlobals();
  });

  function run({ mobile }: { mobile: boolean }) {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("1024px") ? mobile : false,
    }));
    performance.getEntriesByType = () =>
      [{ type: "navigate" }] as unknown as PerformanceEntryList;
    // The serialised source must run on its own, without module scope.
    new Function(bootScript)();
  }

  function animationEnd(name: string) {
    const e = new Event("animationend", { bubbles: true });
    Object.defineProperty(e, "animationName", { value: name });
    document.body.dispatchEvent(e);
  }

  it("is self-contained and marks <html> on mobile", () => {
    run({ mobile: true });
    expect(document.documentElement.dataset.boot).toBe("on");
  });

  it("does nothing on the desktop", () => {
    run({ mobile: false });
    expect(document.documentElement.dataset.boot).toBeUndefined();
  });

  it("skips on the first press and cleans up after the fade-out", () => {
    run({ mobile: true });
    animationEnd("boot-blob");
    expect(document.documentElement.dataset.boot).toBe("on");
    window.dispatchEvent(new Event("pointerdown"));
    expect(document.documentElement.dataset.boot).toBe("done");
    animationEnd("boot-skip");
    expect(document.documentElement.dataset.boot).toBeUndefined();
    // Listeners are gone: later presses do not bring it back.
    window.dispatchEvent(new Event("keydown"));
    expect(document.documentElement.dataset.boot).toBeUndefined();
  });

  it("swallows the click of the skipping tap, and only that one", () => {
    run({ mobile: true });
    window.dispatchEvent(new Event("pointerdown"));
    const click = () => {
      const e = new MouseEvent("click", { bubbles: true, cancelable: true });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(click()).toBe(true);
    expect(click()).toBe(false);
  });

  it("lets clicks through when a key skipped it", () => {
    run({ mobile: true });
    window.dispatchEvent(new Event("keydown"));
    expect(document.documentElement.dataset.boot).toBe("done");
    const e = new MouseEvent("click", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  it("ends by itself and when restored from the back/forward cache", () => {
    run({ mobile: true });
    animationEnd("boot-out");
    expect(document.documentElement.dataset.boot).toBeUndefined();

    run({ mobile: true });
    const show = new Event("pageshow");
    Object.defineProperty(show, "persisted", { value: true });
    window.dispatchEvent(show);
    expect(document.documentElement.dataset.boot).toBeUndefined();
  });
});
