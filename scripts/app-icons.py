"""The site's icons: favicon, Apple touch icon and the web app manifest's icons.

All of them are the clay logo blob with the monogram, drawn like .boot-blob
(src/styles/boot.css): its shape, its inset light and shade, the monogram in
Bricolage Grotesque 800 at the same axes. Colours come from src/styles/tokens.css,
the monogram from src/config/site.ts, the glyphs from the site's own font, outlined,
so the SVG favicon looks the same without any web font. Rerun after changing one
of them:

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli resvg_py
    brew install pngquant
    /tmp/ft/bin/python scripts/app-icons.py

Writes src/app/icon.svg, src/app/favicon.ico (16, 32, 48 px), src/app/apple-icon.png
(180 px) and public/icons/ (192 and 512 px, plus a maskable 512 px tile).

The favicon stays drawn, so it reads at tab size. The larger raster icons show the
same blob as a modelled clay object: assets/icons/clay-blob.png, a generated render
(Higgsfield GPT Image 2.6 from the drawn icon, background removed, trimmed to the blob).
"""

import base64
import math
import re
import struct
import subprocess
from pathlib import Path

import resvg_py
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
TOKENS = (ROOT / "src" / "styles" / "tokens.css").read_text()
SITE = (ROOT / "src" / "config" / "site.ts").read_text()
FONT = ROOT / "src" / "fonts" / "bricolage-grotesque-latin.woff2"
CLAY = ROOT / "assets" / "icons" / "clay-blob.png"
# .boot-blob: weight 800, "opsz" 96, "wdth" 88, letter-spacing -0.05em.
AXES = {"wght": 800, "opsz": 96, "wdth": 88}
TRACKING = -0.05

# .boot-blob is 104 x 96 px with font-size 2.5rem; the icons use the same units.
BLOB_W, BLOB_H, FONT_SIZE = 104.0, 96.0, 40.0
# border-radius: 46% 54% 50% 50% / 54% 48% 52% 46% (tl, tr, br, bl).
RADII_X = (0.46, 0.54, 0.50, 0.50)
RADII_Y = (0.54, 0.48, 0.52, 0.46)


def token(name: str) -> tuple[float, float, float]:
    """The day value of a token (the first :root block) as oklch (L 0..1, C, h)."""
    match = re.search(rf"--{name}:\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)", TOKENS)
    if not match:
        raise SystemExit(f"--{name} not found in tokens.css")
    lightness, chroma, hue = (float(v) for v in match.groups())
    return lightness / 100, chroma, hue


def oklab(lch: tuple[float, float, float]) -> tuple[float, float, float]:
    lightness, chroma, hue = lch
    rad = math.radians(hue)
    return lightness, chroma * math.cos(rad), chroma * math.sin(rad)


def mix(a, b, share_a: float):
    """color-mix(in oklab, a share_a, b)."""
    la, lb = oklab(a), oklab(b)
    return tuple(share_a * x + (1 - share_a) * y for x, y in zip(la, lb))


def hex_color(lab: tuple[float, float, float]) -> str:
    lightness, a, b = lab
    lc = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    mc = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    sc = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
    linear = (
        4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
        -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
        -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
    )

    def channel(x: float) -> int:
        v = 12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055
        return round(min(1, max(0, v)) * 255)

    return "#" + "".join(f"{channel(x):02x}" for x in linear)


CORAL = token("clay-coral")
HI = token("clay-hi")
LO = token("clay-lo")
COLORS = {
    "coral": hex_color(oklab(CORAL)),
    "glyph": hex_color(oklab(token("clay-glyph"))),
    "light": hex_color(mix(CORAL, HI, 0.40)),
    "shade": hex_color(mix(CORAL, LO, 0.70)),
    "glyph_light": hex_color(mix(CORAL, HI, 0.55)),
    "wall": hex_color(oklab(token("wall-base"))),
    "blob1": hex_color(oklab(token("blob-1"))),
    "blob3": hex_color(oklab(token("blob-3"))),
}


def monogram_path() -> tuple[str, float, float, float]:
    """The monogram as one SVG path at FONT_SIZE, baseline at y = 0.

    Returns the path, its advance width and the font's ascender and descender.
    """
    text = re.search(r'monogram:\s*"([^"]+)"', SITE).group(1)
    font = instantiateVariableFont(TTFont(FONT), AXES, updateFontNames=False)
    scale = FONT_SIZE / font["head"].unitsPerEm
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    pen = SVGPathPen(glyphs)
    x = 0.0
    for i, char in enumerate(text):
        name = cmap[ord(char)]
        glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0)))
        x += glyphs[name].width * scale
        if i < len(text) - 1:
            x += TRACKING * FONT_SIZE
    hhea = font["hhea"]
    return pen.getCommands(), x, hhea.ascent * scale, hhea.descent * scale


def blob_path(x: float, y: float, w: float, h: float) -> str:
    """The CSS border-radius shape of .boot-blob as an SVG path."""
    tl, tr, br, bl = ((rx * w, ry * h) for rx, ry in zip(RADII_X, RADII_Y))
    return (
        f"M{x + tl[0]:.2f} {y:.2f}"
        f"H{x + w - tr[0]:.2f}"
        f"A{tr[0]:.2f} {tr[1]:.2f} 0 0 1 {x + w:.2f} {y + tr[1]:.2f}"
        f"V{y + h - br[1]:.2f}"
        f"A{br[0]:.2f} {br[1]:.2f} 0 0 1 {x + w - br[0]:.2f} {y + h:.2f}"
        f"H{x + bl[0]:.2f}"
        f"A{bl[0]:.2f} {bl[1]:.2f} 0 0 1 {x:.2f} {y + h - bl[1]:.2f}"
        f"V{y + tl[1]:.2f}"
        f"A{tl[0]:.2f} {tl[1]:.2f} 0 0 1 {x + tl[0]:.2f} {y:.2f}Z"
    )


GLYPHS, ADVANCE, ASCENT, DESCENT = monogram_path()


def blob(x: float, y: float, scale: float = 1.0, *, small: bool = False) -> str:
    """The clay blob with its monogram, its box at (x, y), scaled from 104 x 96.

    `small` is the favicon cut for 16 to 48 px: a larger monogram without the light
    edge under it, so the two letters stay apart at tab size.
    """
    shape = blob_path(0, 0, BLOB_W, BLOB_H)
    glyph_scale = 1.4 if small else 1.0
    # CSS centres the line box (ascender to descender), not the ink.
    baseline = BLOB_H / 2 + (ASCENT + DESCENT) / 2 * glyph_scale
    text_x = (BLOB_W - ADVANCE * glyph_scale) / 2
    edge = (
        ""
        if small
        else f'<path d="{GLYPHS}" fill="{COLORS["glyph_light"]}" transform="translate(0 1)"/>'
    )
    # Outside of the blob, for the inset shadows: a frame around the shape.
    frame = f"M-60 -60H{BLOB_W + 60}V{BLOB_H + 60}H-60Z{shape}"
    return f"""<g transform="translate({x:.2f} {y:.2f}) scale({scale:.4f})">
<clipPath id="b"><path d="{shape}"/></clipPath>
<filter id="s1" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="s2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="9"/></filter>
<path d="{shape}" fill="{COLORS["coral"]}"/>
<g clip-path="url(#b)">
<path d="{frame}" fill-rule="evenodd" fill="{COLORS["light"]}" transform="translate(8 8)" filter="url(#s1)"/>
<path d="{frame}" fill-rule="evenodd" fill="{COLORS["shade"]}" transform="translate(-10 -11)" filter="url(#s2)"/>
</g>
<g transform="translate({text_x:.2f} {baseline:.2f}) scale({glyph_scale})">
{edge}
<path d="{GLYPHS}" fill="{COLORS["glyph"]}"/>
</g>
</g>"""


def svg(size: int, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" '
        f'width="{size}" height="{size}">{body}</svg>'
    )


def icon_svg(*, small: bool = False) -> str:
    """Transparent: only the blob, as wide as the square allows."""
    scale = 104 / BLOB_W
    return svg(104, blob(0, (104 - BLOB_H * scale) / 2, scale, small=small))


def clay(x: float, y: float, size: float) -> str:
    """The clay render of the blob, a square image, its box at (x, y)."""
    data = base64.b64encode(CLAY.read_bytes()).decode()
    return (
        f'<image x="{x:.2f}" y="{y:.2f}" width="{size:.2f}" height="{size:.2f}" '
        f'href="data:image/png;base64,{data}"/>'
    )


def clay_svg() -> str:
    """Transparent: only the clay blob, as wide as the square allows."""
    return svg(104, clay(0, 0, 104))


def tile_svg() -> str:
    """A full square for iOS and maskable icons: the day wallpaper, the blob within
    the maskable safe zone (the inner 80 % circle)."""
    size = 512
    blob_size = 0.72 * size
    offset = (size - blob_size) / 2
    wallpaper = f"""<defs>
<radialGradient id="w1" cx="0.1" cy="0.95" r="0.8"><stop offset="0" stop-color="{COLORS["blob1"]}"/><stop offset="1" stop-color="{COLORS["blob1"]}" stop-opacity="0"/></radialGradient>
<radialGradient id="w3" cx="0.9" cy="0.05" r="0.8"><stop offset="0" stop-color="{COLORS["blob3"]}"/><stop offset="1" stop-color="{COLORS["blob3"]}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="{size}" height="{size}" fill="{COLORS["wall"]}"/>
<rect width="{size}" height="{size}" fill="url(#w1)" opacity="0.7"/>
<rect width="{size}" height="{size}" fill="url(#w3)" opacity="0.7"/>"""
    return svg(size, wallpaper + clay(offset, offset, blob_size))


def png(source: str, size: int) -> bytes:
    return bytes(resvg_py.svg_to_bytes(svg_string=source, width=size, height=size))


def ico(images: list[tuple[int, bytes]]) -> bytes:
    """An ICO file with PNG entries (supported by every browser since IE 11)."""
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = len(header) + 16 * len(images)
    entries, data = b"", b""
    for size, image in images:
        entries += struct.pack(
            "<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(image), offset
        )
        offset += len(image)
        data += image
    return header + entries + data


def main() -> None:
    favicon, icon, tile = icon_svg(small=True), clay_svg(), tile_svg()
    # Browsers draw the SVG at tab size, so it is the favicon cut as well.
    (ROOT / "src" / "app" / "icon.svg").write_text(favicon + "\n")
    (ROOT / "src" / "app" / "favicon.ico").write_bytes(
        ico([(s, png(favicon, s)) for s in (16, 32, 48)])
    )
    (ROOT / "src" / "app" / "apple-icon.png").write_bytes(png(tile, 180))
    out = ROOT / "public" / "icons"
    out.mkdir(exist_ok=True)
    (out / "icon-192.png").write_bytes(png(icon, 192))
    (out / "icon-512.png").write_bytes(png(icon, 512))
    (out / "icon-maskable-512.png").write_bytes(png(tile, 512))
    # The clay texture makes the PNGs heavy; a palette keeps them near the drawn size.
    rasters = [ROOT / "src" / "app" / "apple-icon.png", *sorted(out.glob("*.png"))]
    for path in rasters:
        subprocess.run(
            ["pngquant", "--quality", "80-95", "--speed", "1", "--strip", "--force",
             "--output", str(path), str(path)],
            check=True,
        )
    print("colours:", COLORS)


if __name__ == "__main__":
    main()
