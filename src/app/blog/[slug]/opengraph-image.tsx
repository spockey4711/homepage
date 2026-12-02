import { site } from "@/config/site";
import { POST_SLUGS } from "@/lib/content/blog";
import { renderShareImage, shareImageMetadata } from "@/lib/seo/share-image";
import { postShareImage } from "@/lib/seo/share-images";

export function generateStaticParams() {
  return POST_SLUGS.map((slug) => ({ slug }));
}

export async function generateImageMetadata({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}) {
  const image = postShareImage((await params).slug);
  return image ? shareImageMetadata(image, `Blog · ${site.owner}`) : [];
}

export default async function Image({ params }: PageProps<"/blog/[slug]">) {
  const image = postShareImage((await params).slug);
  if (!image) return new Response(null, { status: 404 });
  return renderShareImage(image);
}
