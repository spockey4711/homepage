import type { CSSProperties } from "react";

import type { ClayColor } from "@/config/navigation";

/**
 * Inline style of a clay tile: the clay (--c) and its deep tone (--d), the colour a glyph
 * pressed into that clay takes (docs/ICONS.md, tokens.css).
 */
export function clayStyle(color: ClayColor): CSSProperties {
  return {
    "--c": `var(--clay-${color})`,
    "--d": `var(--clay-${color}-deep)`,
  } as CSSProperties;
}
