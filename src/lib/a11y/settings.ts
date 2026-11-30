// Bedienungshilfen (docs/adr/0008): the visitor's display settings for this visit.
//
// The attributes on <html> are the single source of truth: CSS reads them, scripts ask
// `reducedMotion()`, the panel shows them. The three that have an operating system
// counterpart start from its media query, set before the first paint by a <head> script
// and kept in sync while the visitor has not touched them. Nothing is stored: a reload
// starts again from the system settings.

/** A setting that follows a system media query until the visitor changes it. */
export type SystemPref = "motion" | "transparency" | "contrast";
export type A11yToggle = SystemPref | "text";

/** Per system setting: media query, attribute value when on, attribute value when off. */
export const SYSTEM_PREFS: readonly (readonly [
  SystemPref,
  string,
  string,
  string,
])[] = [
  ["motion", "(prefers-reduced-motion: reduce)", "reduce", "full"],
  ["transparency", "(prefers-reduced-transparency: reduce)", "reduce", "full"],
  ["contrast", "(prefers-contrast: more)", "more", "normal"],
];

export const COLOR_FILTERS = [
  "none",
  "protanopia",
  "deuteranopia",
  "tritanopia",
  "grayscale",
] as const;
export type ColorFilter = (typeof COLOR_FILTERS)[number];

export interface A11ySettings {
  motion: boolean;
  transparency: boolean;
  contrast: boolean;
  text: boolean;
  filter: ColorFilter;
}

/**
 * Sets the system settings' attributes from their media queries, except the ones the
 * visitor has set (`own`). Self-contained: it is also serialised into the <head> script,
 * so it may not reference anything outside its body.
 */
export function syncSystemPrefs(
  prefs: readonly (readonly [string, string, string, string])[],
  own: readonly string[],
): void {
  const root = document.documentElement;
  for (const [key, query, on, off] of prefs) {
    if (own.includes(key)) continue;
    let match = false;
    try {
      match = window.matchMedia(query).matches;
    } catch {
      // A browser without matchMedia keeps the full experience.
    }
    root.dataset[key] = match ? on : off;
  }
}

/** Inline script for <head>: the system settings before the first paint. */
export const a11yBootScript = `try{(${syncSystemPrefs.toString()})(${JSON.stringify(
  SYSTEM_PREFS,
)},[])}catch(e){}`;

function onValue(key: SystemPref): string {
  return SYSTEM_PREFS.find((p) => p[0] === key)![2];
}

function offValue(key: SystemPref): string {
  return SYSTEM_PREFS.find((p) => p[0] === key)![3];
}

function isFilter(value: string | undefined): value is ColorFilter {
  return (COLOR_FILTERS as readonly string[]).includes(value ?? "");
}

/** The settings as the attributes on `root` say. */
export function readSettings(root: HTMLElement): A11ySettings {
  const d = root.dataset;
  return {
    motion: d.motion === onValue("motion"),
    transparency: d.transparency === onValue("transparency"),
    contrast: d.contrast === onValue("contrast"),
    text: d.text === "large",
    filter: isFilter(d.filter) ? d.filter : "none",
  };
}

/**
 * Whether motion is reduced right now: the visitor's choice, else the system's. Ask at
 * the moment of the animation, not once on mount, so a change applies at once.
 */
export function reducedMotion(): boolean {
  const value = document.documentElement.dataset.motion;
  if (value) return value === onValue("motion");
  return window.matchMedia(SYSTEM_PREFS[0]![1]).matches;
}

/* ------------------------------------------------------------------ store */

/** The settings the visitor has changed on this page load (module memory only). */
const own = new Set<SystemPref>();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function setToggle(key: A11yToggle, on: boolean): void {
  const root = document.documentElement;
  if (key === "text") {
    if (on) root.dataset.text = "large";
    else delete root.dataset.text;
  } else {
    own.add(key);
    root.dataset[key] = on ? onValue(key) : offValue(key);
  }
  emit();
}

export function setFilter(filter: ColorFilter): void {
  const root = document.documentElement;
  if (filter === "none") delete root.dataset.filter;
  else root.dataset.filter = filter;
  emit();
}

/** Back to the system settings, no filter, normal text. */
export function resetSettings(): void {
  own.clear();
  const root = document.documentElement;
  delete root.dataset.text;
  delete root.dataset.filter;
  syncSystemPrefs(SYSTEM_PREFS, []);
  emit();
}

/** Follows changes of the system settings the visitor has not set. */
export function followSystem(): () => void {
  const queries = SYSTEM_PREFS.map(([, query]) => window.matchMedia(query));
  const sync = () => {
    syncSystemPrefs(SYSTEM_PREFS, [...own]);
    emit();
  };
  for (const mq of queries) mq.addEventListener("change", sync);
  return () => {
    for (const mq of queries) mq.removeEventListener("change", sync);
  };
}

/** Whether anything differs from the system settings. */
export function isCustomised(root: HTMLElement): boolean {
  if (root.dataset.text || root.dataset.filter) return true;
  return SYSTEM_PREFS.some(([key, query, on]) => {
    if (!own.has(key)) return false;
    return (root.dataset[key] === on) !== window.matchMedia(query).matches;
  });
}

/** For useSyncExternalStore: a string that changes whenever a setting does. */
export function settingsSnapshot(): string {
  const root = document.documentElement;
  const s = readSettings(root);
  return [
    s.motion,
    s.transparency,
    s.contrast,
    s.text,
    s.filter,
    isCustomised(root),
  ].join(" ");
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test helper: forget the visitor's choices. */
export function forgetOwnSettings(): void {
  own.clear();
}
