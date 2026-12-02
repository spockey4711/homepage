import type { Metadata } from "next";

import { BlogIndex } from "@/components/blog/BlogIndex";
import { BlogOverlay } from "@/components/blog/BlogOverlay";
import { BLOG_COLOR } from "@/content/blog";
import { listPosts } from "@/lib/content/blog";
import { blogIndexMetadata } from "@/lib/seo/blog-metadata";

/** Same title as the page: the window lives at the same address. */
export function generateMetadata(): Promise<Metadata> {
  return blogIndexMetadata();
}

/** The blog opened from the desktop: its list as a window over the running OS. */
export default function BlogWindow() {
  const count = listPosts().length;
  return (
    <BlogOverlay
      meta={count === 1 ? "1 Text" : `${count} Texte`}
      color={BLOG_COLOR}
      label="Blog"
      width={840}
    >
      <BlogIndex inWindow />
    </BlogOverlay>
  );
}
