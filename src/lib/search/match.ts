import type { WohinEntry, WohinHit } from "./types";

// Live search of "Wohin?". About 25 entries, so a plain scan per keystroke is enough:
// no debounce, no fuzzy index. Rules (docs/MOBIL-FEINPLANUNG.md, section 4):
// - lower case and without diacritics ("uber" finds "Über"),
// - every token of the query must occur as a substring of the label or a keyword,
// - name starts with the query before name contains it before keyword-only matches,
//   ties keep the order of the index.

interface Folded {
  /** Lower case, without combining marks. */
  text: string;
  /** For every UTF-16 unit of `text` the index in the input it came from. */
  source: number[];
}

/** Folds a string for matching and remembers where each folded character came from. */
export function fold(value: string): Folded {
  let text = "";
  const source: number[] = [];
  let i = 0;
  for (const ch of value) {
    const folded = ch.normalize("NFD").toLowerCase().replace(/\p{M}/gu, "");
    text += folded;
    // One entry per UTF-16 unit, so indexes into `text` work directly.
    for (let k = 0; k < folded.length; k++) source.push(i);
    i += ch.length;
  }
  return { text, source };
}

/** Query tokens, folded. Empty for a blank query. */
export function tokenize(query: string): string[] {
  return fold(query).text.split(/\s+/).filter(Boolean);
}

type Rank = 0 | 1 | 2;

interface Scored {
  hit: WohinHit;
  rank: Rank;
  order: number;
}

function mergeRanges(
  ranges: (readonly [number, number])[],
): (readonly [number, number])[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = out.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  return out;
}

function score(
  entry: WohinEntry,
  tokens: string[],
): Omit<Scored, "order"> | null {
  const label = fold(entry.label);
  const keywords = entry.keywords.map((k) => fold(k).text);
  const marks: (readonly [number, number])[] = [];
  let onlyKeyword = false;
  for (const token of tokens) {
    const at = label.text.indexOf(token);
    if (at >= 0) {
      const end = at + token.length - 1;
      // Map back to the original label; a folded character may stem from a longer one.
      const last = label.source[end]!;
      const next = label.source.find((s) => s > last) ?? entry.label.length;
      marks.push([label.source[at]!, next]);
    } else if (keywords.some((k) => k.includes(token))) {
      onlyKeyword = true;
    } else {
      return null;
    }
  }
  const rank: Rank = onlyKeyword
    ? 2
    : label.text.startsWith(tokens[0]!)
      ? 0
      : 1;
  return { hit: { entry, marks: mergeRanges(marks) }, rank };
}

/** Matching entries for a query, best first. A blank query matches nothing. */
export function searchWohin(
  index: readonly WohinEntry[],
  query: string,
): WohinHit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const scored: Scored[] = [];
  index.forEach((entry, order) => {
    const s = score(entry, tokens);
    if (s) scored.push({ ...s, order });
  });
  return scored
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((s) => s.hit);
}
