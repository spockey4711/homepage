import { Text } from "@/components/content/Text";
import { noteDate, repoUrl, type CommitFeed } from "@/lib/werkbank/commits";

/**
 * The latest public commits as paper notes under the bench. Without a public repo, or
 * while GitHub cannot be reached, one note says so instead; the bench never stays empty.
 */
export function CommitNotes({
  feed,
  noRepo,
}: {
  feed: CommitFeed;
  /** Yannik's sentence for a project without a public repo. */
  noRepo: string;
}) {
  return (
    <section className="wb-notes" aria-labelledby="wb-notes-h">
      <div className="wb-notes-head">
        <h3 id="wb-notes-h">Letzte Commits</h3>
        {feed.status !== "no-repo" ? (
          <a
            className="wb-repo"
            href={repoUrl(feed.repo)}
            target="_blank"
            rel="noopener"
          >
            {feed.repo}
            <span className="sr-only"> (GitHub, neuer Tab)</span>
          </a>
        ) : null}
      </div>
      {feed.status === "ok" ? (
        <ol className="wb-paper">
          {feed.commits.map((c) => (
            <li key={c.sha} className="wb-note">
              <a href={c.url} target="_blank" rel="noopener">
                {c.type ? <span className="wb-stamp">{c.type}</span> : null}
                <span className="wb-subject">{c.subject}</span>
                <span className="wb-foot">
                  <time dateTime={c.date}>{noteDate(c.date)}</time>
                  <code>{c.sha}</code>
                </span>
                <span className="sr-only"> (GitHub, neuer Tab)</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <div className="wb-paper">
          <div className="wb-note wb-note-alone">
            {feed.status === "no-repo" ? (
              <>
                <p className="wb-note-k">Noch kein öffentliches Repo</p>
                <Text className="wb-note-t">{noRepo}</Text>
              </>
            ) : (
              <>
                <p className="wb-note-k">GitHub gerade nicht erreichbar</p>
                <p className="wb-note-t">
                  <a href={repoUrl(feed.repo)} target="_blank" rel="noopener">
                    Commits auf GitHub ansehen
                    <span className="sr-only"> (neuer Tab)</span>
                  </a>
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
