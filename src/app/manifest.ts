import type { MetadataRoute } from "next";

import { osLabel, site } from "@/config/site";
import { PHASE_THEME_COLOR } from "@/lib/time/theme-color";

/**
 * Web app manifest: name, icons and colours when the site is added to a home screen.
 * Icons from scripts/app-icons.py. The colours are the day phase, the default without
 * JavaScript; once open, the boot script tints the bar to the current phase.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.owner} · ${osLabel}`,
    short_name: site.osName,
    description: site.description,
    lang: site.locale,
    start_url: "/",
    scope: "/",
    // Keeps back and reload where the platform offers them; iOS opens the browser.
    display: "minimal-ui",
    background_color: PHASE_THEME_COLOR.day,
    theme_color: PHASE_THEME_COLOR.day,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
