import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { IMAGE_SIZES, SHELL_MEDIA } from "@/shells/config";
import type { ShellId } from "@/shells/types";

// SHELL_MEDIA is the single source of the breakpoint. The shell stylesheets cannot import
// it, so this test keeps them in sync: every top-level @media of a shell must start with
// the shell's query, nothing in a shell.css may apply outside its shell.

function topLevelMediaHeads(css: string): string[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const heads: string[] = [];
  let depth = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    else if (depth === 0 && src.startsWith("@media", i)) {
      const open = src.indexOf("{", i);
      heads.push(
        src
          .slice(i + "@media".length, open)
          .trim()
          .replace(/\s+/g, " "),
      );
      i = open - 1;
    }
  }
  return heads;
}

/** Minimal evaluator for the range queries used by the shells ("a, b" = or). */
function matches(query: string, width: number, height: number): boolean {
  return query.split(",").some((part) =>
    part
      .trim()
      .split(" and ")
      .every((feature) => {
        const m = /^\((width|height) (<|<=|>=|>) ([\d.]+)px\)$/.exec(
          feature.trim(),
        );
        if (!m) throw new Error(`unsupported media feature: ${feature}`);
        const value = m[1] === "width" ? width : height;
        const limit = Number(m[3]);
        if (m[2] === "<") return value < limit;
        if (m[2] === "<=") return value <= limit;
        if (m[2] === ">=") return value >= limit;
        return value > limit;
      }),
  );
}

function shellCss(id: ShellId): string {
  return fs.readFileSync(
    path.join(process.cwd(), "src/shells", id, "shell.css"),
    "utf8",
  );
}

describe("shell media queries", () => {
  it("finds top-level heads and skips nested ones and comments", () => {
    const css = `/* @media (x) { */ @media (a) { .b { c: d } @media (e) { .f {} } } .g {}`;
    expect(topLevelMediaHeads(css)).toEqual(["(a)"]);
  });

  it("desktop shell.css only uses the desktop query, optionally narrowed", () => {
    const heads = topLevelMediaHeads(shellCss("desktop"));
    expect(heads.length).toBeGreaterThan(0);
    expect(heads).toContain(SHELL_MEDIA.desktop);
    for (const head of heads) {
      expect(
        head === SHELL_MEDIA.desktop ||
          head.startsWith(`${SHELL_MEDIA.desktop} and `),
        head,
      ).toBe(true);
    }
  });

  it("mobile shell.css uses exactly the mobile query (refinements nest inside)", () => {
    // The mobile query is a list ("a, b"); appending "and ..." would only narrow the
    // last item, so mobile refinements have to be nested @media blocks.
    const heads = topLevelMediaHeads(shellCss("mobile"));
    expect(heads.length).toBeGreaterThan(0);
    for (const head of heads) expect(head).toBe(SHELL_MEDIA.mobile);
  });

  it("exactly one shell matches every viewport, devices land where planned", () => {
    const at = (w: number, h: number): ShellId[] =>
      (Object.keys(SHELL_MEDIA) as ShellId[]).filter((id) =>
        matches(SHELL_MEDIA[id], w, h),
      );
    // Collected and asserted once: 47,600 single expects took up to 9 s under load
    // and ran into the 5 s test timeout.
    const ambiguous: string[] = [];
    for (let w = 300; w <= 2000; w += 0.25) {
      for (const h of [390, 599, 599.5, 599.99, 600, 630, 900]) {
        const shells = at(w, h);
        if (shells.length !== 1) ambiguous.push(`${w} x ${h}: ${shells}`);
      }
    }
    expect(ambiguous).toEqual([]);
    const devices: [string, number, number, ShellId][] = [
      ["iPhone", 390, 844, "mobile"],
      ["small Android", 360, 640, "mobile"],
      ["phone landscape", 844, 390, "mobile"],
      ["iPad portrait", 820, 1180, "mobile"],
      ["just below", 1023, 800, "mobile"],
      ["zoomed just below", 1023.99, 800, "mobile"],
      ["short window", 1440, 599, "mobile"],
      ["boundary", 1024, 700, "desktop"],
      ["boundary height", 1024, 600, "desktop"],
      ["iPad landscape", 1180, 820, "desktop"],
      ["iPad mini landscape", 1133, 690, "desktop"],
      ["laptop 1366 x 768", 1366, 630, "desktop"],
    ];
    for (const [name, w, h, id] of devices)
      expect(at(w, h), name).toEqual([id]);
  });

  it("image sizes follow the desktop query", () => {
    for (const sizes of Object.values(IMAGE_SIZES)) {
      expect(sizes.startsWith(`${SHELL_MEDIA.desktop} `)).toBe(true);
    }
  });
});
