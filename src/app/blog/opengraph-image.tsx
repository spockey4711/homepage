import { site } from "@/config/site";
import { renderShareImage, shareImageMetadata } from "@/lib/seo/share-image";
import { blogShareImage } from "@/lib/seo/share-images";

export function generateImageMetadata() {
  return shareImageMetadata(blogShareImage, `Blog · ${site.owner}`);
}

export default function Image() {
  return renderShareImage(blogShareImage);
}
