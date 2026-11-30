import { osLabel, site, siteDescription } from "@/config/site";
import {
  renderShareImage,
  shareImageSize,
  shareImageType,
} from "@/lib/seo/share-image";

export const alt = `${site.owner} · ${osLabel}`;
export const size = shareImageSize;
export const contentType = shareImageType;

/** The home page and every page without its own image. */
export default function Image() {
  return renderShareImage({
    windowTitle: `${osLabel} · ${site.osTagline}`,
    windowMeta: new URL(site.url).host,
    title: site.owner,
    text: siteDescription,
    color: "coral",
  });
}
