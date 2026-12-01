"""Core and rest subsets of the site's two preloaded variable fonts.

Both fonts are preloaded and so sit on the path to the first paint on phones (HOME-5).
Their full Latin files carry many glyphs German text never needs. This splits each into
a core (ASCII, the German letters and the punctuation the site sets) that layout.tsx
preloads, and a rest with every other glyph. Both faces share one family through
`unicode-range`, so a page loads the rest only if it shows a character outside the core.
All axes, glyph outlines and OpenType features stay as they are; only kerning between a
core and a rest glyph is lost, as with any unicode-range split. Rerun after changing a
font in src/fonts/ or the core below, then copy the printed ranges into layout.tsx:

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
    /tmp/ft/bin/python scripts/font-subsets.py
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "src" / "fonts"
SOURCES = ["bricolage-grotesque-latin", "instrument-sans-latin"]

# The printed unicode-range of each file goes into its localFont() in src/app/layout.tsx.
# Bricolage leaves a few symbols out (CORES below).
CORE = [
    *range(0x20, 0x7F),  # ASCII
    0xA0,  # no-break space
    0xA7,  # section sign
    0xA9,  # copyright sign
    0xB7,  # middle dot
    0xC4,  # Ä
    0xD6,  # Ö
    0xDC,  # Ü
    0xDF,  # ß
    0xE4,  # ä
    0xE9,  # é
    0xF6,  # ö
    0xFC,  # ü
    0x2011,  # non-breaking hyphen
    0x2018,  # ‘
    0x2019,  # ’
    0x201A,  # ‚
    0x201C,  # “
    0x201D,  # ”
    0x201E,  # „
    0x2026,  # …
    0x20AC,  # €
]

# Bricolage only sets headings, names and numbers, never code or running text. These
# ASCII symbols go to its rest: together they cost 13 KB of kerning and outlines in
# the preloaded core (HOME-69). A heading that shows one still renders it, from the
# rest file; tests/e2e/loading.spec.ts fails if the start page ever needs it.
DISPLAY_ONLY_REST = {ord(c) for c in "#$*+<=>@\\^_`{|}"}
CORES = {
    "bricolage-grotesque-latin": [c for c in CORE if c not in DISPLAY_ONLY_REST],
    "instrument-sans-latin": CORE,
}


def unicode_range(codepoints: list[int]) -> str:
    """CSS unicode-range for the code points, with runs folded into spans."""
    spans: list[str] = []
    start = prev = codepoints[0]
    for cp in [*codepoints[1:], None]:
        if cp is not None and cp == prev + 1:
            prev = cp
            continue
        spans.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
        if cp is not None:
            start = prev = cp
    return ", ".join(spans)


def write(source: Path, unicodes: list[int], out: Path) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    # Keep the glyph names (post table v2): without them Chrome on macOS rasterizes
    # the variable outlines a little differently, visible as a pixel diff.
    options.glyph_names = True
    font = TTFont(source)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(out)
    print(f"{out.name}: {out.stat().st_size // 1024} KB")
    print(f"  unicode-range: {unicode_range(unicodes)}")


def main() -> None:
    for name in SOURCES:
        source = FONTS / f"{name}.woff2"
        covered = set(TTFont(source).getBestCmap())
        core = sorted(covered & set(CORES[name]))
        rest = sorted(covered - set(CORES[name]))
        write(source, core, FONTS / f"{name}-core.woff2")
        write(source, rest, FONTS / f"{name}-rest.woff2")


if __name__ == "__main__":
    main()
