// Names that must never appear on the site, kept out of the repo itself: the
// always-on lists hold only SHA-256 digests of the lowercase terms, with their
// length. Failures print a digest prefix, never the name.
//
// - NDA_TERMS: the NDA capstone project and its client.
// - PRIVATE_PROJECT_TERMS: private projects, unreleased projects and forks.
//
// Both match anywhere inside a run of letters, digits and hyphens, so plurals,
// compounds, slugs and URLs are caught too.
// - PRIVATE_SLUG_TERMS: private projects whose names are ordinary German words
//   (one is even a day phase). They match only as a whole path segment followed
//   by "/", the way they appear in a repo link, never in prose.
//
// To check more terms locally, list them one per line in `.forbidden-terms` at
// the repo root (gitignored, `#` starts a comment). They are matched like the
// NDA terms.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

type HashedTerm = readonly [length: number, sha256: string];

const NDA_TERMS: readonly HashedTerm[] = [
  [7, "7d735364cc2a70a30fc2fe74095e757a9c1cc2f1c4ff6dd555e5d1eefaf1c873"],
  [11, "a97ed42e2f42b5acb9d58fdbc4997992339ae75d8f612b3715b36bca8ef9b4ba"],
];

const PRIVATE_PROJECT_TERMS: readonly HashedTerm[] = [
  [7, "6faf156297b2e3d8da727e5fb2f055a2bb7450be1de40af19156c1ad17ac90ab"],
  [8, "5d9184bae9b38f9062ccbaada1e6b553de5ff743fee6758225e711cc8af62988"],
  [15, "245ee0772d59d7b11c7d94920a656fbf7f48dce6c98e23503cf8229894982b94"],
  [18, "a63e280f681966fcedb60eec7c04caab2a127359b094aa1027cf1eb38a357100"],
  [14, "7371d9caa1ae2f1c0629bc578c56f407ee767c492f0bc6381446723c505ccaec"],
  [6, "a522822e2aad5e7e870dd7ab898b2d218ae0eda0724a5dd0efc2f03c599a3967"],
  [12, "6f0f8fd8e5ea28a20c30129e1a48a68b47563928ca3a1313680bcf16a6b043b9"],
  [10, "df685b8aea5f3a4d104c322425e214aa8bd835cb40cbd750e7be61bae06e7dc2"],
  [11, "47114a797a7166630cef875b8c3fcc94380aa2e39466d82a9f65810c6124f578"],
  [8, "6a171c1f2e9d47585353843dcc790276dfa665b6d3cbbeb847593e74a55c3474"],
  [10, "5fffd8f2a9f3d996a7840302e17e8e88f35a43c4e7aabf45ac0ecee825e9650a"],
  [15, "72c33663cc20d5e66d6fbe7e920fe6c0c15a4badedb104a6153ab844b1ab8df5"],
  [10, "e260a9409602edc4bd75977347d2c028e127283bcb213439f8a9be4d84fb9a4a"],
  [4, "94775713528491a1769017cfe98d2d6b5dcc474bf2d2064289cf340fbfedd6ce"],
];

const PRIVATE_SLUG_TERMS: ReadonlySet<string> = new Set([
  "9938203baec828780c6cafd3474624913fadb320fc80fc05d52db47133df0ec7",
  "3a630904bb8cca4fd755e4a91d5ab57ef560173730620426244c5849898ccc28",
]);

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function byLength(terms: readonly HashedTerm[]): Map<number, Set<string>> {
  const map = new Map<number, Set<string>>();
  for (const [length, digest] of terms) {
    map.set(length, (map.get(length) ?? new Set()).add(digest));
  }
  return map;
}

function localTerms(): string[] {
  const file = path.join(process.cwd(), ".forbidden-terms");
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.replace(/#.*/, "").trim().toLowerCase())
    .filter(Boolean);
}

const nda = byLength(NDA_TERMS);
const privateProjects = byLength(PRIVATE_PROJECT_TERMS);
const local = localTerms();

/** Lowercase runs of letters, digits and hyphens in `text`, deduplicated. */
function words(text: string): Set<string> {
  return new Set(
    text
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{N}-]+/gu),
  );
}

function findHashed(
  word: string,
  terms: Map<number, Set<string>>,
  found: Set<string>,
): void {
  for (const [length, digests] of terms) {
    for (let i = 0; i + length <= word.length; i++) {
      const digest = sha256(word.slice(i, i + length));
      if (digests.has(digest)) found.add(`hashed term ${digest.slice(0, 8)}`);
    }
  }
}

/** Every NDA term (or local `.forbidden-terms` entry) found in `text`. */
export function findForbiddenTerms(text: string): string[] {
  const found = new Set<string>();
  for (const word of words(text)) {
    findHashed(word, nda, found);
    for (const term of local) if (word.includes(term)) found.add(term);
  }
  return [...found];
}

/** Every private project name found in `text`, including slugs in repo paths. */
export function findPrivateProjects(text: string): string[] {
  const found = new Set<string>();
  for (const word of words(text)) findHashed(word, privateProjects, found);
  const lower = text.normalize("NFC").toLowerCase();
  for (const [segment] of lower.matchAll(/[\p{L}\p{N}-]+(?=\/)/gu)) {
    const digest = sha256(segment);
    if (PRIVATE_SLUG_TERMS.has(digest)) {
      found.add(`hashed term ${digest.slice(0, 8)}`);
    }
  }
  return [...found];
}
