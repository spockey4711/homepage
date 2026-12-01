import { createCologneClock } from "./cologne-clock";
import { applyThemeColor, PHASE_THEME_COLOR } from "./theme-color";

/**
 * Inline script for <head>: sets <html data-phase> before the first paint so the
 * wallpaper never flashes the wrong time of day. It is the serialised factory from
 * cologne-clock.ts, so there is exactly one implementation of the sun math. Then the
 * theme colour follows the phase (theme-color.ts).
 */
export const phaseBootScript = `(${createCologneClock.toString()})().boot();(${applyThemeColor.toString()})(${JSON.stringify(PHASE_THEME_COLOR)},document.documentElement.dataset.phase);`;
