import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { BlogIndex } from "@/components/blog/BlogIndex";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import { BLOG_COLOR } from "@/content/blog";
import { listPosts } from "@/lib/content/blog";
import { blogMetadata } from "@/lib/seo/blog-metadata";

export const metadata: Metadata = blogMetadata({
  title: "Blog",
  path: "/blog",
  imageBase: "/blog",
});

/** Direct visit: the list of posts as a window on the wallpaper, server-rendered. */
export default function BlogPage() {
  const count = listPosts().length;
  return (
    <main id="main" className="blog-page">
      <SpaceLabel label="Blog" />
      <section
        className="win blog-win"
        aria-labelledby="blog-title"
        style={{ "--dot": `var(--clay-${BLOG_COLOR})` } as CSSProperties}
      >
        <div className="win-bar">
          <Link className="shade shade-x" href="/">
            <span className="sr-only">Blog schließen, zurück zum Desktop</span>
          </Link>
          <p className="win-title">Blog</p>
          <span className="grip" aria-hidden="true" />
          <span className="win-meta">
            {count === 1 ? "1 Text" : `${count} Texte`}
          </span>
        </div>
        <div className="win-body">
          <BlogIndex
            inWindow={false}
            title={
              <h1 className="blog-title" id="blog-title">
                Blog
              </h1>
            }
          />
        </div>
      </section>
    </main>
  );
}
