import type { CSSProperties, ReactNode } from "react";

import { mdxComponents } from "@/components/content/mdx-components";
import { Text } from "@/components/content/Text";
import { BlogCss } from "@/components/os/RouteCss";
import { listPosts, postHref } from "@/lib/content/blog";
import { FEED_PATH } from "@/lib/content/feed";
import { getPage } from "@/lib/content/mdx";

import { BlogLink } from "./BlogLink";
import { PostKicker, PostTitle } from "./PostArticle";

/**
 * The list of posts, newest first, shared by the page (/blog) and the window. On the
 * page the masthead is its h1 and the titles are h2; in the window the bar's h2 says
 * "Blog" and the titles are h3.
 */
export async function BlogIndex({
  inWindow,
  title,
}: {
  inWindow: boolean;
  /** The page's h1, above everything. */
  title?: ReactNode;
}) {
  const posts = listPosts();
  const Intro = await getPage("blog");
  const Item = inWindow ? "h3" : "h2";
  return (
    <div className="blog">
      <BlogCss />
      <div className="blog-head">
        {title}
        <div className="blog-intro">
          <Intro components={mdxComponents} />
        </div>
        <a className="blog-feed" href={FEED_PATH}>
          Feed abonnieren
        </a>
      </div>
      {posts.length === 0 ? (
        // `data-empty` marks a linked list without content (tests/e2e/links.spec.ts).
        <p className="blog-empty" data-empty="">
          Noch keine Texte.
        </p>
      ) : (
        <ol className="blog-list">
          {posts.map((post) => (
            <li
              key={post.slug}
              className="blog-item"
              style={
                { "--dot": `var(--clay-${post.meta.farbe})` } as CSSProperties
              }
            >
              <Item className="blog-item-title">
                <BlogLink href={postHref(post.slug)} inWindow={inWindow}>
                  <PostTitle title={post.meta.titel} />
                </BlogLink>
              </Item>
              <PostKicker post={post} className="blog-item-kicker" />
              <Text className="blog-item-dek">{post.meta.beschreibung}</Text>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
