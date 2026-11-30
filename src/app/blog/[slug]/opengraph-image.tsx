import { site } from "@/config/site";
import { formatPostDate, getPostSummary, POST_SLUGS } from "@/lib/content/blog";
import {
  renderShareImage,
  shareImageSize,
  shareImageType,
} from "@/lib/seo/share-image";

export const alt = `Blog · ${site.owner}`;
export const size = shareImageSize;
export const contentType = shareImageType;

export function generateStaticParams() {
  return POST_SLUGS.map((slug) => ({ slug }));
}

/** Per post: its title, lead and clay colour, the date in the title bar. */
export default async function Image({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = getPostSummary(slug);
  if (!post) return new Response(null, { status: 404 });
  return renderShareImage({
    windowTitle: "Blog",
    windowMeta: formatPostDate(post.meta.datum),
    title: post.meta.titel,
    text: post.meta.beschreibung,
    color: post.meta.farbe,
  });
}
