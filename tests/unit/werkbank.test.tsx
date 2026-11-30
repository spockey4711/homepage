import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CommitNotes } from "@/components/werkbank/CommitNotes";
import {
  STATION_OBJECTS,
  stationStates,
  werkbank,
  werkbankChip,
} from "@/content/werkbank";
import {
  cleanSubject,
  fetchCommits,
  isRepo,
  noteDate,
  parseCommits,
  type CommitFeed,
} from "@/lib/werkbank/commits";

import { findForbiddenTerms } from "../support/forbidden-terms";

function apiCommit(
  sha: string,
  message: string,
  date = "2026-11-28T21:15:00Z",
  parents = 1,
) {
  return {
    sha: sha.padEnd(40, "0"),
    html_url: `https://github.com/spockey4711/x/commit/${sha}`,
    parents: Array.from({ length: parents }, () => ({ sha: "p" })),
    commit: { message, author: { date } },
  };
}

describe("stations", () => {
  it("marks done ones, the first open one as current, the rest open", () => {
    expect(
      stationStates([
        { label: "a", object: "platine", done: true },
        { label: "b", object: "chip", done: false },
        { label: "c", object: "paket", done: false },
      ]),
    ).toEqual(["done", "now", "open"]);
  });

  it("has no current station when everything is done", () => {
    expect(
      stationStates([{ label: "a", object: "platine", done: true }]),
    ).toEqual(["done"]);
  });

  it("keeps the data honest: short labels, known objects, done ones first", () => {
    const states = stationStates(werkbank.stations);
    for (const s of werkbank.stations) {
      expect(s.label.length).toBeLessThanOrEqual(20);
      expect(STATION_OBJECTS).toContain(s.object);
    }
    // No done station after an open one: the bench is worked through in order.
    expect(states.join(",")).toMatch(/^(done,)*(now(,open)*)?$|^(done,)*done$/);
    expect(new Set(werkbank.stations.map((s) => s.label)).size).toBe(
      werkbank.stations.length,
    );
    if (werkbank.repo) expect(isRepo(werkbank.repo)).toBe(true);
    expect(findForbiddenTerms(JSON.stringify(werkbank))).toEqual([]);
  });

  it("names the project in the live chip", () => {
    expect(werkbankChip).toBe(`baut gerade: ${werkbank.name}`);
  });
});

describe("commit notes", () => {
  it("turns a Conventional Commit into a stamp and a subject", () => {
    expect(cleanSubject("feat(os): fold windows in place\n\nbody")).toEqual({
      type: "feat",
      subject: "fold windows in place",
    });
    expect(cleanSubject("Initial commit")).toEqual({
      type: null,
      subject: "Initial commit",
    });
  });

  it("never shows en or em dashes or emoji", () => {
    const { subject } = cleanSubject(
      "fix: a \u{2013} b \u{2014} c \u{1F680} :sparkles: done",
    );
    expect(subject).toBe("a - b - c done");
    expect(subject).not.toMatch(/[\u{2013}\u{2014}\p{Extended_Pictographic}]/u);
  });

  it("shortens long subjects", () => {
    const { subject } = cleanSubject(`chore: ${"x".repeat(200)}`);
    expect(subject.length).toBe(80);
    expect(subject.endsWith("...")).toBe(true);
  });

  it("parses the API list, skips merges and anything malformed", () => {
    const notes = parseCommits([
      apiCommit("aaaaaaa1", "Merge pull request #1", undefined, 2),
      apiCommit("bbbbbbb2", "fix: the cat"),
      { sha: 1 },
      null,
      { ...apiCommit("ccccccc3", "x"), html_url: "https://evil.example/x" },
      apiCommit("ddddddd4", "docs: adr", "not a date"),
      apiCommit("eeeeeee5", "feat: bench"),
    ]);
    expect(notes.map((n) => n.sha)).toEqual(["bbbbbbb", "eeeeeee"]);
    expect(notes[0]).toMatchObject({ type: "fix", subject: "the cat" });
    expect(parseCommits({ message: "Not Found" })).toEqual([]);
  });

  it("stops at the note count", () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      apiCommit(`a${i}`, `feat: ${i}`),
    );
    expect(parseCommits(many)).toHaveLength(4);
  });

  it("dates notes in Cologne", () => {
    // 23:30 UTC on the 30th is already the 1st in Cologne.
    expect(noteDate("2026-11-30T23:30:00Z")).toBe("01.12.2026");
  });

  it("accepts only owner/name as a repo", () => {
    expect(isRepo("spockey4711/homepage")).toBe(true);
    expect(isRepo("spockey4711/../x")).toBe(false);
    expect(isRepo("https://github.com/a/b")).toBe(false);
    expect(isRepo("a/b?x=1")).toBe(false);
  });
});

describe("fetchCommits", () => {
  const ok = (body: unknown, status = 200) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("returns the notes", async () => {
    const f = ok([apiCommit("abc1234", "feat: x")]);
    const feed = await fetchCommits("o/r", f as unknown as typeof fetch);
    expect(feed.status).toBe("ok");
    expect(f).toHaveBeenCalledWith(
      "https://api.github.com/repos/o/r/commits?per_page=20",
      expect.anything(),
    );
  });

  it("falls back on the rate limit, errors, offline and empty answers", async () => {
    for (const f of [
      ok({ message: "API rate limit exceeded" }, 403),
      ok({}, 500),
      ok([]),
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    ]) {
      expect(await fetchCommits("o/r", f as unknown as typeof fetch)).toEqual({
        status: "unavailable",
        repo: "o/r",
      });
    }
  });

  it("never asks GitHub for a malformed repo", async () => {
    const f = ok([]);
    await fetchCommits("../../x", f as unknown as typeof fetch);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("<CommitNotes>", () => {
  afterEach(cleanup);

  const renderFeed = (feed: CommitFeed) =>
    render(<CommitNotes feed={feed} noRepo="[Satz von Yannik]" />);

  it("lays out the commits as links to GitHub", () => {
    renderFeed({
      status: "ok",
      repo: "o/r",
      commits: parseCommits([apiCommit("abc1234", "fix: the cat")]),
    });
    const link = screen.getByRole("link", { name: /the cat/ });
    expect(link).toHaveAttribute(
      "href",
      "https://github.com/spockey4711/x/commit/abc1234",
    );
    expect(link).toHaveAttribute("rel", "noopener");
    expect(screen.getByText("fix")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /o\/r/ })).toHaveAttribute(
      "href",
      "https://github.com/o/r",
    );
  });

  it("says when there is no public repo, with Yannik's sentence", () => {
    renderFeed({ status: "no-repo" });
    expect(screen.getByText("Noch kein öffentliches Repo")).toBeInTheDocument();
    expect(screen.getByText("[Satz von Yannik]")).toHaveClass("ph");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("points to GitHub when it cannot be reached", () => {
    renderFeed({ status: "unavailable", repo: "o/r" });
    expect(
      screen.getByText("GitHub gerade nicht erreichbar"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Commits auf GitHub ansehen/ }),
    ).toHaveAttribute("href", "https://github.com/o/r");
  });
});
