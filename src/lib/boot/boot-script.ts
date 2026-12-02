import { SHELL_MEDIA } from "@/shells/config";

import { shouldBoot, startBoot } from "./boot-screen";

/**
 * Inline script for <head>: marks <html data-js> (CSS hides controls that need script,
 * like the mobile pill, when it is missing), marks <html data-loaded> a frame after the
 * load event (smooth scrolling starts there, base.css) and decides about the loading
 * screen before the first paint.
 */
export const bootScript = `document.documentElement.setAttribute("data-js","");addEventListener("load",function(){requestAnimationFrame(function(){document.documentElement.setAttribute("data-loaded","")})});(${startBoot.toString()})(${shouldBoot.toString()},${JSON.stringify(SHELL_MEDIA.mobile)});`;
