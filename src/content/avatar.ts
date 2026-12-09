// Yannik as a clay figure, beside "Über mich". Its own module: profile.ts is read by
// Playwright under plain Node, which cannot import images.

import type { StaticImageData } from "next/image";

import { site } from "@/config/site";

import avatarClay from "../../assets/profile/avatar-clay.jpg";

/**
 * A generated illustration (Higgsfield Seedream 5.0 Pro from his own photos), never
 * shown as a photo of him.
 */
export const avatar: { image: StaticImageData; alt: string } = {
  image: avatarClay,
  alt: `${site.owner} als Knetfigur`,
};
