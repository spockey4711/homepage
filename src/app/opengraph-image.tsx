import { osLabel, site } from "@/config/site";
import { renderShareImage, shareImageMetadata } from "@/lib/seo/share-image";
import { homeShareImage } from "@/lib/seo/share-images";

export function generateImageMetadata() {
  return shareImageMetadata(homeShareImage, `${site.owner} · ${osLabel}`);
}

/** The home page and every page without its own image. */
export default function Image() {
  return renderShareImage(homeShareImage);
}
