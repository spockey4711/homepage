// The mobile loading screen (docs/MOBIL-FEINPLANUNG.md, section 3). Decided and run by an
// inline <head> script before the first paint; the animation itself is pure CSS
// (src/styles/boot.css), so it ends on time even if hydration hangs. Nothing is stored:
// "once per visit" follows from the navigation type and the referrer.
//
// Both functions are serialised with toString() into that script (boot-script.ts).
// Keep them free of references to anything outside their own bodies.

export interface BootEnv {
  path: string;
  search: string;
  /** PerformanceNavigationTiming.type, null if the browser does not report it. */
  navigationType: string | null;
  referrer: string;
  origin: string;
  /** The mobile shell's media query matches. */
  mobile: boolean;
  reducedMotion: boolean;
  prerendering: boolean;
  webdriver: boolean;
}

/** Whether this page load shows the loading screen. */
export function shouldBoot(env: BootEnv): boolean {
  // Deep links show their content at once.
  if (env.path !== "/") return false;
  // No reload, no back/forward.
  if (env.navigationType !== "navigate") return false;
  // Coming from another page of this site.
  const ref = env.referrer;
  if (ref === env.origin || ref.startsWith(env.origin + "/")) return false;
  if (!env.mobile || env.reducedMotion || env.prerendering) return false;
  // Automated browsers skip it, unless a test asks for it with ?boot=1.
  if (env.webdriver && new URLSearchParams(env.search).get("boot") !== "1") {
    return false;
  }
  return true;
}

/**
 * Reads the environment, sets <html data-boot="on"> when the screen shows, lets the first
 * pointer or key press skip it (data-boot="done", the click of that tap is swallowed) and removes the attribute once the
 * fade-out has ended, so a page restored from the back/forward cache never shows it.
 */
export function startBoot(
  decide: (env: BootEnv) => boolean,
  mobileMedia: string,
): void {
  try {
    const root = document.documentElement;
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const show = decide({
      path: location.pathname,
      search: location.search,
      navigationType: nav ? nav.type : null,
      referrer: document.referrer,
      origin: location.origin,
      mobile: matchMedia(mobileMedia).matches,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      prerendering:
        (document as Document & { prerendering?: boolean }).prerendering ===
        true,
      webdriver: navigator.webdriver === true,
    });
    if (!show) return;
    root.dataset.boot = "on";

    // The tap that skips must not reach the page: WebKit fires its click only after the
    // screen has faded, onto whatever lies beneath, so that one click is swallowed.
    // Only that tap's click: a swipe or a dropped tap brings none, and the next
    // pointerdown starts a new gesture whose click must count.
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      stopSwallowing();
    };
    const stopSwallowing = () => {
      removeEventListener("click", swallow, true);
      removeEventListener("pointerdown", stopSwallowing, true);
    };
    const skip = (e: Event) => {
      if (root.dataset.boot !== "on") return;
      root.dataset.boot = "done";
      if (e.type !== "pointerdown") return;
      addEventListener("click", swallow, true);
      // Added while this pointerdown is dispatched, so it first runs on the next one.
      addEventListener("pointerdown", stopSwallowing, true);
      setTimeout(stopSwallowing, 600);
    };
    const finish = () => {
      delete root.dataset.boot;
      removeEventListener("pointerdown", skip, true);
      removeEventListener("keydown", skip, true);
      document.removeEventListener("animationend", onEnd);
      removeEventListener("pageshow", onShow);
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.animationName === "boot-out" || e.animationName === "boot-skip") {
        finish();
      }
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) finish();
    };
    addEventListener("pointerdown", skip, true);
    addEventListener("keydown", skip, true);
    document.addEventListener("animationend", onEnd);
    addEventListener("pageshow", onShow);
  } catch {
    // Without the APIs above there simply is no loading screen.
  }
}
