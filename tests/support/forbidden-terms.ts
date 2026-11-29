// Names that must never appear in visible text (the NDA capstone project and its
// client), kept out of the repo itself: the always-on list holds only SHA-256
// digests of the lowercase terms. A term matches anywhere inside a word, so
// plurals, compounds and URLs are caught too.
//
// To check more terms locally, list them one per line in `.forbidden-terms` at
// the repo root (gitignored, `#` starts a comment). They are matched the same way.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** SHA-256 hex digests of lowercase forbidden terms, with their length. */
const HASHED_TERMS: readonly { length: number; sha256: string }[] = [
  {
    length: 7,
    sha256: "7d735364cc2a70a30fc2fe74095e757a9c1cc2f1c4ff6dd555e5d1eefaf1c873",
  },
  {
    length: 11,
    sha256: "a97ed42e2f42b5acb9d58fdbc4997992339ae75d8f612b3715b36bca8ef9b4ba",
  },
];

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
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

const local = localTerms();
const hashes = new Map<number, Set<string>>();
for (const { length, sha256: digest } of HASHED_TERMS) {
  hashes.set(length, (hashes.get(length) ?? new Set()).add(digest));
}

/** Lowercase letter and digit runs of `text`, deduplicated. */
function words(text: string): Set<string> {
  return new Set(
    text
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu),
  );
}

/**
 * Returns a description of every forbidden term found in `text`. Hashed terms are
 * reported only by their digest prefix, so a failing test does not print the name.
 */
export function findForbiddenTerms(text: string): string[] {
  const found = new Set<string>();
  for (const word of words(text)) {
    for (const [length, digests] of hashes) {
      for (let i = 0; i + length <= word.length; i++) {
        const digest = sha256(word.slice(i, i + length));
        if (digests.has(digest)) found.add(`hashed term ${digest.slice(0, 8)}`);
      }
    }
    for (const term of local) if (word.includes(term)) found.add(term);
  }
  return [...found];
}
