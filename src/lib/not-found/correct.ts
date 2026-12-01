// The cat's autocorrect on the 404 page: which real page a mistyped address most likely
// meant, how many typos it has, and which letters stay, move, go or come when the cat
// pushes the address into shape. Pure and small: about 20 destinations, one path.

/** A place the 404 page can suggest. */
export interface Destination {
  /** Where "Ja, zu ..." leads, e.g. "/blog" or "/#kontakt". */
  href: string;
  /** Name in "Die Katze meint: ...". */
  label: string;
  /** Further spellings it is found by (slugs, anchors), already normalised. */
  keys: readonly string[];
  /** A static file outside the app (/2001): reached by a full page load. */
  reload?: boolean;
}

export interface Suggestion {
  destination: Destination;
  score: number;
}

/** Below this similarity the cat rather yawns than guesses. */
export const MIN_SCORE = 0.55;

/** The path as the visitor typed it: decoded, without query, hash and trailing slash. */
export function displayPath(pathname: string): string {
  const p = decodeSafe(pathname)
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .slice(0, 120);
  return p.startsWith("/") ? p || "/" : `/${p}`;
}

/** Lower case, umlauts spelled out, no file extension, no outer slashes. */
export function normalize(value: string): string {
  return decodeSafe(value)
    .toLowerCase()
    .replace(/[?#].*$/, "")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/\.(html?|php|aspx?)$/, "")
    .replace(/^\/+|\/+$/g, "");
}

/** A label or name as a URL slug: "Über mich" becomes "ueber-mich". */
export function slugify(value: string): string {
  return normalize(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Edit distance where two swapped neighbours count as one typo (optimal string
 * alignment): "blgo" is one typo away from "blog", as a person would count it.
 */
export function typos(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 1; j <= n; j++) d[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      let best = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[m]![n]!;
}

function similarity(a: string, b: string): number {
  return 1 - typos(a, b) / Math.max(a.length, b.length, 1);
}

/** How well a normalised path fits one destination, 0 to about 1. */
function score(path: string, destination: Destination): number {
  const last = path.split("/").filter(Boolean).at(-1) ?? "";
  let best = 0;
  const keys = [
    ...destination.keys,
    normalize(destination.href),
    slugify(destination.label),
  ];
  for (const key of keys) {
    if (!key) continue;
    best = Math.max(best, similarity(path, key), similarity(last, key) * 0.97);
    // A piece of the slug ("/fuel") or the slug inside more ("/fuelivo-app").
    if (last.length >= 3 && key.includes(last)) {
      best = Math.max(best, 0.62 + last.length / 60);
    }
    if (last.length >= 3 && key.length >= 3 && last.includes(key)) {
      best = Math.max(best, 0.6);
    }
  }
  return best;
}

/**
 * The page the visitor most likely meant, or null if nothing is close enough. Ties
 * keep the order of the destinations. A destination the path already is never counts:
 * that page exists, so it was not the typo.
 */
export function suggest(
  pathname: string,
  destinations: readonly Destination[],
): Suggestion | null {
  const path = normalize(pathname);
  if (!path) return null;
  const typed = displayPath(pathname);
  let found: Suggestion | null = null;
  for (const destination of destinations) {
    if (destination.href === typed) continue;
    const s = score(path, destination);
    if (s >= MIN_SCORE && (!found || s > found.score)) {
      found = { destination, score: s };
    }
  }
  return found;
}

export interface Alignment {
  /** For every letter of the typed path: its index in the corrected one, or -1 if it goes. */
  map: number[];
  /** Letters that stay where they are relative to their neighbours (not marked wrong). */
  keep: boolean[];
  /** Indexes of the corrected path that some typed letter moves to. */
  used: Set<number>;
}

/**
 * Which typed letters stay, which move and which go. The longest common subsequence
 * keeps its letters in order; a left-over letter that the correction still needs moves
 * to the nearest free place with the same letter (a swapped pair). Letters of the
 * correction nobody moves to are new.
 */
export function align(from: string, to: string): Alignment {
  const a = [...from];
  const b = [...to];
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i]![j] =
        a[i] === b[j]
          ? dp[i + 1]![j + 1]! + 1
          : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const map = new Array<number>(m).fill(-1);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) map[i++] = j++;
    else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  const used = new Set(map.filter((x) => x >= 0));
  for (let k = 0; k < m; k++) {
    if (map[k]! >= 0) continue;
    let best = -1;
    for (let t = 0; t < n; t++) {
      if (used.has(t) || b[t] !== a[k]) continue;
      if (best < 0 || Math.abs(t - k) < Math.abs(best - k)) best = t;
    }
    if (best >= 0) {
      map[k] = best;
      used.add(best);
    }
  }
  const keep = new Array<boolean>(m).fill(false);
  let last = -1;
  map.forEach((to, k) => {
    if (to > last) {
      keep[k] = true;
      last = to;
    }
  });
  return { map, keep, used };
}
