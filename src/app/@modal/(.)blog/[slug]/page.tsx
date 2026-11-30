import { notFound } from "next/navigation";

import { BlogOverlay } from "@/components/blog/BlogOverlay";
import { PostArticle } from "@/components/blog/PostArticle";
import { getPost, POST_SLUGS } from "@/lib/content/blog";

export function generateStaticParams() {
  return POST_SLUGS.map((slug) => ({ slug }));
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
