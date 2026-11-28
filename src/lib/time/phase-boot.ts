import { createCologneClock } from "./cologne-clock";

/**
 * Inline script for <head>: sets <html data-phase> before the first paint so the
 * wallpaper never flashes the wrong time of day. It is the serialised factory from
 * cologne-clock.ts, so there is exactly one implementation of the sun math.
 */
export const phaseBootScript = `(${createCologneClock.toString()})().boot();`;
