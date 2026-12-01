// The browser's theme colour (address bar, installed app title bar) follows the day
// phase: it is the phase's wall colour, --wall-base in src/styles/tokens.css, so the
// bar runs into the wallpaper. `media` on the meta tag can only follow the system
// colour scheme, not Cologne's sun, so the <head> boot script sets it after the phase
// (phase-boot.ts) and the OS keeps it in step when the phase changes (os-context.tsx).

import { oklchHex } from "@/lib/color/oklch";

import type { Phase } from "./cologne-clock";

/** --wall-base of each phase as oklch [L%, C, h], from tokens.css. */
export const WALL_BASE: Record<Phase, readonly [number, number, number]> = {
  day: [93, 0.03, 78],
  dawn: [90, 0.04, 20],
  dusk: [80, 0.07, 45],
  night: [20, 0.035, 272],
};

/** The theme colour of each phase as hex, for the meta tag. */
export const PHASE_THEME_COLOR = Object.fromEntries(
  Object.entries(WALL_BASE).map(([phase, lch]) => [phase, oklchHex(...lch)]),
) as Record<Phase, string>;

/**
 * Sets <meta name="theme-color"> to the colour of the phase. Every such tag: after
 * hydration Next adds the viewport's tag a second time at the end of <head>. Browsers
 * use the first one, the boot script tints it before the first paint, the OS keeps
 * both in step. Self-contained, it is also serialised into the boot script: keep it
 * free of outside references.
 */
export function applyThemeColor(
  colors: Record<string, string>,
  phase: string | undefined,
): void {
  const color = colors[phase ?? "day"] ?? colors.day;
  if (!color) return;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    if (meta.getAttribute("content") !== color) {
      meta.setAttribute("content", color);
    }
  }
}
