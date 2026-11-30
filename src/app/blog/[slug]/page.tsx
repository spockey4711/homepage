import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";

import { BlogLink } from "@/components/blog/BlogLink";
import { PostArticle } from "@/components/blog/PostArticle";
import { HidePill } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import { getPost, getPostSummary, POST_SLUGS } from "@/lib/content/blog";
import { blogMetadata } from "@/lib/seo/blog-metadata";

export function generateStaticParams() {
  return POST_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostSummary(slug);
  if (!post) return {};
  return blogMetadata({
    title: post.meta.titel,
    description: post.meta.beschreibung,
    path: `/blog/${slug}`,
    imageBase: `/blog/${slug}`,
    post,
  });
}

/** Direct visit: the post as a window on the wallpaper, server-rendered. */
export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  return (
    <main id="main" className="blog-page">
      <HidePill />
      <SpaceLabel label="Blog" />
      <div
        className="win blog-win blog-win-post"
        style={{ "--dot": `var(--clay-${post.meta.farbe})` } as CSSProperties}
      >
        <div className="win-bar">
          <BlogLink className="shade shade-x" href="/blog" inWindow={false}>
            <span className="sr-only">Text schließen, zu allen Texten</span>
          </BlogLink>
          <p className="win-title">Blog</p>
          <span className="grip" aria-hidden="true" />
          <span className="win-meta">{post.minutes} Min.</span>
        </div>
        <div className="win-body">
          <PostArticle post={post} inWindow={false} />
        </div>
      </div>
      {/* Mobile: where the ywOS pill sits, like "Zurück" over the page. */}
      <BlogLink className="cs-back only-mobile" href="/blog" inWindow={false}>
        Alle Texte
      </BlogLink>
    </main>
  );
}
