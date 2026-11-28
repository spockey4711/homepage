import { SHELL_MEDIA } from "@/shells/config";

import { shouldBoot, startBoot } from "./boot-screen";

/**
 * Inline script for <head>: marks <html data-js> (CSS hides controls that need script,
 * like the mobile pill, when it is missing) and decides about the loading screen before
 * the first paint.
 */
export const bootScript = `document.documentElement.setAttribute("data-js","");(${startBoot.toString()})(${shouldBoot.toString()},${JSON.stringify(SHELL_MEDIA.mobile)});`;
