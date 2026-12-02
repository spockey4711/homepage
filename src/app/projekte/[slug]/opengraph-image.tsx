import { site } from "@/config/site";
import { FEATURED_SLUGS } from "@/content/projects";
import { renderShareImage, shareImageMetadata } from "@/lib/seo/share-image";
import { caseShareImage } from "@/lib/seo/share-images";

export function generateStaticParams() {
  return FEATURED_SLUGS.map((slug) => ({ slug }));
}

export async function generateImageMetadata({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}) {
  const image = await caseShareImage((await params).slug);
  return image ? shareImageMetadata(image, `Case Study · ${site.owner}`) : [];
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const image = await caseShareImage((await params).slug);
  if (!image) return new Response(null, { status: 404 });
  return renderShareImage(image);
}
