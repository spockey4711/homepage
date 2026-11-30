import { site } from "@/config/site";
import { listPosts } from "@/lib/content/blog";
import { buildAtomFeed, FEED_TYPE } from "@/lib/content/feed";

/** The blog's Atom feed. Built from the post files only, so it prerenders. */
export function GET() {
  const xml = buildAtomFeed(listPosts(), {
    siteUrl: site.url,
    title: `Blog von ${site.owner}`,
    author: site.owner,
  });
  return new Response(xml, {
    headers: { "Content-Type": `${FEED_TYPE}; charset=utf-8` },
  });
}
