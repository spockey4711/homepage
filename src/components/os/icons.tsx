// The ywOS glyphs (docs/ICONS.md): one family on a 24-unit grid, drawn from a coil (a
// round stroke) and at most one pebble (the filled mass the eye lands on). The paths come
// from assets/glyphs/ywos via scripts/glyphs.mts. Colours come from CSS: on a clay tile
// the glyph is pressed into the clay in that clay's deep tone, elsewhere it takes
// currentColor. Decorative: always aria-hidden.

import { COIL_WIDTH, PEBBLE_OUTLINE } from "@/lib/glyphs/grid";

import { glyphPaths } from "./glyphs.generated";

export type IconName = keyof typeof glyphPaths;

export function Glyph({ name }: { name: IconName }) {
  const g: { coil?: string; pebble?: string; evenodd?: true } =
    glyphPaths[name];
  return (
    <svg
      className="glyph"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {g.coil ? (
        <path
          className="g-coil"
          d={g.coil}
          fill="none"
          stroke="currentColor"
          strokeWidth={COIL_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {g.pebble ? (
        <path
          className="g-peb"
          d={g.pebble}
          fill="currentColor"
          fillRule={g.evenodd ? "evenodd" : undefined}
          stroke="currentColor"
          strokeWidth={PEBBLE_OUTLINE}
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
