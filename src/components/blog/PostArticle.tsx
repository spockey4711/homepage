import type { CSSProperties } from "react";

import { Text } from "@/components/content/Text";
import { BlogCss } from "@/components/os/RouteCss";
import { TouchArea } from "@/components/os/RouteStyle";
import {
  formatPostDate,
  neighbours,
  postHref,
  type Post,
  type PostSummary,
} from "@/lib/content/blog";
import { FEED_PATH } from "@/lib/content/feed";
import { isPlaceholder } from "@/lib/content/placeholder";

import { blogComponents } from "./blog-mdx";
import { BlogLink } from "./BlogLink";

/** A post title; a "[...]" placeholder keeps its marker. */
export function PostTitle({ title }: { title: string }) {
  return isPlaceholder(title) ? <span className="ph">{title}</span> : title;
}

/** Date, reading time and, for drafts, the draft mark. */
export function PostKicker({
  post,
  className,
}: {
  post: PostSummary;
  className: string;
}) {
  const { datum, aktualisiert, entwurf } = post.meta;
  return (
    <p className={className}>
      <time dateTime={datum}>{formatPostDate(datum)}</time>
      <span className="post-sep" aria-hidden="true" />
      <span>{post.minutes} Min. Lesezeit</span>
      {aktualisiert ? (
        <>
          <span className="post-sep" aria-hidden="true" />
          <span>
            aktualisiert{" "}
            <time dateTime={aktualisiert}>{formatPostDate(aktualisiert)}</time>
          </span>
        </>
      ) : null}
      {entwurf ? <span className="post-draft">Entwurf</span> : null}
    </p>
  );
}

function Neighbour({
  post,
  label,
  rel,
  inWindow,
}: {
  post: PostSummary | null;
  label: string;
  rel: string;
  inWindow: boolean;
}) {
  if (!post) return null;
  return (
    <BlogLink
      href={postHref(post.slug)}
      inWindow={inWindow}
      className={`post-nb post-nb-${rel}`}
      rel={rel}
    >
      <span className="post-nb-l">{label}</span>
      <b className="post-nb-t">
        <PostTitle title={post.meta.titel} />
      </b>
    </BlogLink>
  );
}

/**
 * One post, shared by the full page (/blog/<slug>) and the window over the desktop.
 * `inWindow` sets the heading ranks (h3 title under the bar's h2, sections h4) and
 * how the links at the end navigate (BlogLink).
 */
export function PostArticle({
  post,
  inWindow,
}: {
  post: Post;
  inWindow: boolean;
}) {
  const { meta, Body } = post;
  const Title = inWindow ? "h3" : "h1";
  const { newer, older } = neighbours(post.slug);
  const titleId = `post-title-${post.slug}`;
  return (
    <article
      className="post"
      aria-labelledby={titleId}
      style={{ "--dot": `var(--clay-${meta.farbe})` } as CSSProperties}
    >
      <BlogCss />
      <header className="post-head">
        <Title className="post-title" id={titleId}>
          <PostTitle title={meta.titel} />
        </Title>
        <PostKicker post={post} className="post-kicker" />
        <Text className="post-dek">{meta.beschreibung}</Text>
      </header>
      <div className="post-prose">
        <Body components={blogComponents(inWindow ? 4 : 2)} />
      </div>
      <footer className="post-foot">
        {newer || older ? (
          <nav className="post-nbs" aria-label="Weitere Texte">
            <Neighbour
              post={older}
              label="Älterer Text"
              rel="prev"
              inWindow={inWindow}
            />
            <Neighbour
              post={newer}
              label="Neuerer Text"
              rel="next"
              inWindow={inWindow}
            />
          </nav>
        ) : null}
        <p className="post-end">
          <BlogLink href="/blog" inWindow={inWindow} className="post-all">
            Alle Texte
          </BlogLink>
          <a className="post-feed" href={FEED_PATH}>
            Feed
          </a>
        </p>
        <TouchArea selector=".post-feed" />
      </footer>
    </article>
  );
}
