import { site } from "@/config/site";
import { BLOG_COLOR } from "@/content/blog";
import {
  renderShareImage,
  shareImageSize,
  shareImageType,
} from "@/lib/seo/share-image";

export const alt = `Blog · ${site.owner}`;
export const size = shareImageSize;
export const contentType = shareImageType;

/** The list of posts: the blog's name and the owner's positioning line. */
export default function Image() {
  return renderShareImage({
    windowTitle: "Blog",
    windowMeta: site.owner,
    title: "Blog",
    text: site.positioning,
    color: BLOG_COLOR,
  });
}
