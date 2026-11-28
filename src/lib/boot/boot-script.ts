import { SHELL_MEDIA } from "@/shells/config";

import { shouldBoot, startBoot } from "./boot-screen";

/** Inline script for <head>: decides about the loading screen before the first paint. */
export const bootScript = `(${startBoot.toString()})(${shouldBoot.toString()},${JSON.stringify(SHELL_MEDIA.mobile)});`;
