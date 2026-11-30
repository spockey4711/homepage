import { werkbank } from "@/content/werkbank";
import { readCommits } from "@/lib/werkbank/read-commits";

import { CommitNotes } from "./CommitNotes";

/** Server side of the workbench: the cached commits of its project (docs/adr/0006). */
export async function WerkbankNotes() {
  const feed = await readCommits(werkbank.repo);
  return <CommitNotes feed={feed} noRepo={werkbank.noRepo} />;
}
