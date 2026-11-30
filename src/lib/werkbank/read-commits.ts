import { cacheLife, cacheTag } from "next/cache";

import { fetchCommits, type CommitFeed } from "./commits";

/**
 * The workbench's commit notes, read on the server and cached, never from the browser
 * (no visitor's IP goes to GitHub). Part of the static shell (docs/adr/0006, "Werkbank"):
 * the build fetches them, the server refreshes them in the background, an hour after a
 * good answer and five minutes after a failed one. Unauthenticated, that is at most 12
 * requests an hour even while GitHub is down, far inside its limit of 60 for one IP.
 */
export async function readCommits(
  repo: string | undefined,
): Promise<CommitFeed> {
  "use cache";
  cacheTag("werkbank-commits");
  if (!repo) {
    cacheLife("max");
    return { status: "no-repo" };
  }
  const feed = await fetchCommits(repo);
  if (feed.status === "ok") cacheLife("hours");
  // Expire stays above five minutes, so the notes stay in the prerendered shell.
  else cacheLife({ stale: 300, revalidate: 300, expire: 3600 });
  return feed;
}
