// The glyph family (docs/ICONS.md): reads the SVG sources and writes the module the site
// renders. Run after changing a file in assets/glyphs/ywos:
//   node scripts/glyphs.mts
// The unit test (tests/unit/glyphs.test.ts) fails while the module is out of date.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";

import {
  glyphModule,
  parseGlyph,
  type Glyph,
} from "../src/lib/glyphs/source.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

export const MODULE_SOURCE = "assets/glyphs/ywos";
export const MODULE_PATH = "src/components/os/glyphs.generated.ts";

/** The module as it must be on disk: generated, then formatted like every other file. */
export async function moduleText(): Promise<string> {
  const file = join(root, MODULE_PATH);
  const config = await resolveConfig(file);
  return format(glyphModule(readSet("ywos"), MODULE_SOURCE), {
    ...config,
    filepath: file,
  });
}

export function readSet(set: string): Glyph[] {
  const dir = join(root, "assets/glyphs", set);
  return readdirSync(dir)
    .filter((f) => f.endsWith(".svg"))
    .sort()
    .map((f) => parseGlyph(f.slice(0, -4), readFileSync(join(dir, f), "utf8")));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Life OS glyphs are only checked here: the site renders the ywOS set.
  readSet("lifeos");
  writeFileSync(join(root, MODULE_PATH), await moduleText());
  console.log(`${MODULE_PATH} written`);
}
