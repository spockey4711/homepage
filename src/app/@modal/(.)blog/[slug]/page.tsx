import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogOverlay } from "@/components/blog/BlogOverlay";
import { PostArticle } from "@/components/blog/PostArticle";
import { getPost, POST_SLUGS } from "@/lib/content/blog";
import { postMetadata } from "@/lib/seo/blog-metadata";

export function generateStaticParams() {
  return POST_SLUGS.map((slug) => ({ slug }));
}

/** Same title as the page: the window lives at the same address. */
export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  return postMetadata((await params).slug);
}

/** A post opened from the OS or the blog window: a window over the running desktop. */
export default async function PostWindow({
  params,
}: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  return (
    <BlogOverlay
      key={slug}
      meta={`${post.minutes} Min.`}
      color={post.meta.farbe}
      label="Blog"
    >
      <PostArticle post={post} inWindow />
    </BlogOverlay>
  );
}
