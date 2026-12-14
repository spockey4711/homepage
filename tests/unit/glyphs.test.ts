// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { glyphPaths } from "@/components/os/glyphs.generated";
import { oklchToRgb } from "@/lib/color/oklch";
import { parseGlyph } from "@/lib/glyphs/source";

import { MODULE_PATH, moduleText, readSet } from "../../scripts/glyphs.mts";

// The glyph family (docs/ICONS.md): every source file follows the rules, the module the
// site renders matches the sources, and every pressed glyph reads on its clay.

const ROOT = process.cwd();
const CLAYS = ["coral", "yellow", "mint", "blue", "rose", "sand", "lilac"];

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><title>T</title>${body}</svg>`;
const coil = '<path class="coil" stroke-width="2.25" d="M4 4h16"/>';
const pebble =
  '<path class="pebble" fill="currentColor" stroke-width="1" d="M4 4h4v4Z"/>';

describe("glyph sources", () => {
  it.each(["ywos", "lifeos"])("every file in %s follows the rules", (set) => {
    const glyphs = readSet(set);
    expect(glyphs.length).toBeGreaterThan(20);
    for (const g of glyphs) expect(g.coil ?? g.pebble).toBeTruthy();
  });

  it("the site renders exactly the ywOS sources", async () => {
    const onDisk = fs.readFileSync(path.join(ROOT, MODULE_PATH), "utf8");
    expect(onDisk, "run `node scripts/glyphs.mts`").toBe(await moduleText());
    expect(Object.keys(glyphPaths).sort()).toEqual(
      readSet("ywos").map((g) => g.name),
    );
  });

  it("accepts a coil with a pebble on top, and a keyhole cut by even-odd", () => {
    expect(parseGlyph("a", svg(coil + pebble))).toMatchObject({
      coil: "M4 4h16",
      pebble: "M4 4h4v4Z",
    });
    const cut = pebble.replace(
      'stroke-width="1"',
      'stroke-width="1" fill-rule="evenodd"',
    );
    expect(parseGlyph("b", svg(cut)).evenodd).toBe(true);
  });

  it.each([
    ["another weight", svg(coil.replace("2.25", "1.8"))],
    ["a filled coil", svg(coil.replace("<path", '<path fill="red"'))],
    ["a third path", svg(coil + pebble + pebble)],
    ["the pebble under the coil", svg(pebble + coil)],
    ["a circle element", svg('<circle cx="12" cy="12" r="4"/>')],
    ["a transform", svg(coil.replace("<path", '<path transform="rotate(4)"'))],
    ["another grid", svg(coil).replace("0 0 24 24", "0 0 32 32")],
    ["no title", svg(coil).replace("<title>T</title>", "")],
  ])("rejects %s", (_, source) => {
    expect(() => parseGlyph("x", source)).toThrow();
  });
});

describe("clay deep tones", () => {
  const css = fs.readFileSync(path.join(ROOT, "src/styles/tokens.css"), "utf8");
  const token = (name: string): [number, number, number] => {
    const m = new RegExp(
      `--${name}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`,
    ).exec(css);
    if (!m) throw new Error(`--${name} missing`);
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const luminance = (rgb: [number, number, number]) => {
    const lin = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
  };

  it.each(CLAYS)(
    "a glyph pressed into %s clay reads like text (4.5:1)",
    (c) => {
      const clay = luminance(oklchToRgb(...token(`clay-${c}`)));
      const deep = luminance(oklchToRgb(...token(`clay-${c}-deep`)));
      expect((clay + 0.05) / (deep + 0.05)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
