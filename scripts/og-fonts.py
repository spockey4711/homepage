"""Static TTF cuts of the site's own variable fonts for the generated share images.

ImageResponse (Satori) reads only TTF, OTF and WOFF, and of a variable font only its
default instance. This pins the axes the site uses for its headings and body text,
drops the kerning Satori cannot measure and writes plain TTFs to assets/og/. Rerun
after changing a font in src/fonts/:

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
    /tmp/ft/bin/python scripts/og-fonts.py
"""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "fonts"
OUT = ROOT / "assets" / "og"

# Same axes as .cs-title and .boot-blob (src/styles/pages.css, boot.css).
CUTS = {
    "bricolage-700.ttf": (
        "bricolage-grotesque-latin.woff2",
        {"wght": 700, "opsz": 96, "wdth": 90},
    ),
    "bricolage-800.ttf": (
        "bricolage-grotesque-latin.woff2",
        {"wght": 800, "opsz": 96, "wdth": 88},
    ),
    "instrument-500.ttf": ("instrument-sans-latin.woff2", {"wght": 500, "wdth": 100}),
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (source, axes) in CUTS.items():
        font = instantiateVariableFont(
            TTFont(SRC / source), axes, updateFontNames=False
        )
        font.flavor = None
        # Satori measures words without kerning but draws them with it, so every word
        # ends a little early and the spaces come out uneven. Without GPOS both agree.
        del font["GPOS"]
        font.save(OUT / name)
        print(f"{name}: {(OUT / name).stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
