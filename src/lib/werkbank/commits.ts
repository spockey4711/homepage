// The latest public commits of the project on the workbench, as notes. Pure parts here
// (unit tested); the cached server read is in ./read-commits.ts.

/** How many notes lie on the bench. */
export const NOTE_COUNT = 4;

export interface CommitNote {
  sha: string;
  /** Conventional Commit type ("feat", "fix", ...), if the subject has one. */
  type: string | null;
  subject: string;
  /** ISO date of the commit. */
  date: string;
  url: string;
}

export type CommitFeed =
  | { status: "ok"; repo: string; commits: readonly CommitNote[] }
  /** GitHub could not be reached, refused (rate limit) or answered with nonsense. */
  | { status: "unavailable"; repo: string }
  /** The project has no public repo. */
  | { status: "no-repo" };

/** "owner/name", the only shape we ever put into a GitHub URL. */
const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

export function isRepo(repo: string): boolean {
  return REPO.test(repo) && !repo.includes("..");
}

export function repoUrl(repo: string): string {
  return `https://github.com/${repo}`;
}

export function commitsApiUrl(repo: string): string {
  // More than we show: merge commits are dropped.
  return `https://api.github.com/repos/${repo}/commits?per_page=20`;
}

const SUBJECT_MAX = 80;
const CONVENTIONAL = /^([a-z]+)(?:\([^)]*\))?!?:\s*(.+)$/;

/**
 * A commit message as one short line for a note: the first line only, no Conventional
 * Commit prefix (that becomes the stamp), and nothing the site never shows: en and em
 * dashes become hyphens, emoji go.
 */
export function cleanSubject(message: string): {
  type: string | null;
  subject: string;
} {
  const first = message.split("\n", 1)[0] ?? "";
  const plain = first
    .replace(/[\u{2013}\u{2014}]/gu, "-")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    .replace(/:[a-z0-9_+-]+:/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const m = CONVENTIONAL.exec(plain);
  const type = m ? m[1]! : null;
  const subject = m ? m[2]! : plain;
  return {
    type,
    subject:
      subject.length > SUBJECT_MAX
        ? `${subject.slice(0, SUBJECT_MAX - 3).trimEnd()}...`
        : subject,
  };
}

interface ApiCommit {
  sha?: unknown;
  html_url?: unknown;
  parents?: unknown;
  commit?: {
    message?: unknown;
    author?: { date?: unknown } | null;
    committer?: { date?: unknown } | null;
  } | null;
}

/** The notes from the GitHub API's commit list; anything malformed is skipped. */
export function parseCommits(json: unknown, count = NOTE_COUNT): CommitNote[] {
  if (!Array.isArray(json)) return [];
  const notes: CommitNote[] = [];
  for (const raw of json as ApiCommit[]) {
    if (notes.length >= count) break;
    if (!raw || typeof raw !== "object") continue;
    const { sha, html_url: url, parents, commit } = raw;
    const message = commit?.message;
    const date = commit?.author?.date ?? commit?.committer?.date;
    if (
      typeof sha !== "string" ||
      typeof url !== "string" ||
      !url.startsWith("https://github.com/") ||
      typeof message !== "string" ||
      typeof date !== "string" ||
      Number.isNaN(Date.parse(date))
    )
      continue;
    if (Array.isArray(parents) && parents.length > 1) continue;
    const { type, subject } = cleanSubject(message);
    if (!subject) continue;
    notes.push({ sha: sha.slice(0, 7), type, subject, date, url });
  }
  return notes;
}

/** "28.11.2026", in Cologne. */
export function noteDate(iso: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  }).format(new Date(iso));
}

/**
 * Asks GitHub for the repo's latest commits. Never throws: offline, a timeout, the rate
 * limit (403/429) or an odd answer all become "unavailable", and the bench says so.
 */
export async function fetchCommits(
  repo: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 4000,
): Promise<CommitFeed> {
  if (!isRepo(repo)) return { status: "unavailable", repo };
  try {
    const res = await fetchImpl(commitsApiUrl(repo), {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ywos-werkbank",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { status: "unavailable", repo };
    const commits = parseCommits(await res.json());
    return commits.length > 0
      ? { status: "ok", repo, commits }
      : { status: "unavailable", repo };
  } catch {
    return { status: "unavailable", repo };
  }
}
