// Facts around the blog (docs/adr/0009). The texts live in content/blog/*.mdx.

import type { StaticImageData } from "next/image";

import type { ClayColor } from "@/config/navigation";

import zeitAstro from "../../assets/blog/zeit-astro.webp";
import zeitGarage from "../../assets/blog/zeit-garage.webp";
import zeitPressroom from "../../assets/blog/zeit-pressroom.webp";
import zeitWebpage from "../../assets/blog/zeit-webpage.webp";
import fuelivoDesktop from "../../assets/live/fuelivo.de-desktop.png";
// The blog shows pictures edge to edge: this copy keeps its light ground, the
// transparent cut-out (projects.ts) would lose the black case on a dark page.
import micropadHero from "../../assets/projects/micro-pad/case-render-hero-plate.png";

/** Clay colours a post may carry (dot, list markers, share image). */
export const POST_COLORS = [
  "coral",
  "yellow",
  "mint",
  "blue",
  "rose",
  "sand",
  "lilac",
] as const satisfies readonly ClayColor[];

/** Colour of the blog itself: desktop icon, index window, share image. */
export const BLOG_COLOR: ClayColor = "sand";

/**
 * Pictures a post can show, by name: `![Alt](micro-pad-render "Unterschrift")`.
 * Statically imported from assets/ (docs/adr/0003), so next/image knows their size.
 * A post naming a picture that is not here fails the build.
 */
export const blogImages = {
  "fuelivo-desktop": fuelivoDesktop,
  "micro-pad-render": micropadHero,
  // First screen (1440 x 900) of each earlier homepage, cut from public/zeitmaschine/.
  "zeit-webpage": zeitWebpage,
  "zeit-astro": zeitAstro,
  "zeit-pressroom": zeitPressroom,
  "zeit-garage": zeitGarage,
} as const satisfies Record<string, StaticImageData>;

export type BlogImageName = keyof typeof blogImages;

export function blogImage(name: string): StaticImageData | null {
  return Object.hasOwn(blogImages, name)
    ? blogImages[name as BlogImageName]
    : null;
}

/** Words a reader gets through per minute, for the reading time. */
export const WORDS_PER_MINUTE = 200;
