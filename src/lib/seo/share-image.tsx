// The share images (Open Graph, Twitter): an ywOS desktop in miniature. Wallpaper blobs
// on grain, the menu bar with the logo blob, one glass window with the page's title.
// Rendered by ImageResponse (Satori + Resvg): flexbox only, no backdrop blur, no oklch,
// so the tokens from src/styles/tokens.css are converted here. Only existing text.

import { ImageResponse } from "next/og";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import type { ClayColor } from "@/config/navigation";
import { site } from "@/config/site";
import { oklch } from "@/lib/color/oklch";

export const shareImageSize = { width: 1200, height: 630 } as const;
export const shareImageType = "image/jpeg";

// Static cuts of the site's own fonts (scripts/og-fonts.py). Read once at module
// scope: they never change per request (Cache Components, "predictable values").
const fontDir = join(process.cwd(), "assets", "og");
const [display, display800, body] = await Promise.all([
  readFile(join(fontDir, "bricolage-700.ttf")),
  readFile(join(fontDir, "bricolage-800.ttf")),
  readFile(join(fontDir, "instrument-500.ttf")),
]);

/** The clay palette (tokens.css), the same in every day phase. */
const clay: Record<ClayColor, string> = {
  coral: oklch(76, 0.13, 40),
  yellow: oklch(88, 0.12, 92),
  mint: oklch(84, 0.09, 165),
  blue: oklch(80, 0.08, 255),
  rose: oklch(80, 0.09, 10),
  sand: oklch(86, 0.05, 75),
  lilac: oklch(80, 0.08, 305),
};

// Day phase, the default without JavaScript.
const day = {
  wall: oklch(93, 0.03, 78),
  /** --blob-1 to --blob-4 as [L, C, h], faded out at their edge. */
  blobs: [
    [80, 0.145, 46],
    [76, 0.115, 262],
    [91, 0.125, 96],
    [84, 0.095, 168],
  ] as const,
  ink: oklch(23, 0.025, 275),
  ink2: oklch(40, 0.025, 275),
  line: oklch(30, 0.03, 275, 0.12),
  glass: oklch(98, 0.012, 80, 0.62),
  glassStrong: oklch(98.5, 0.01, 80, 0.86),
  glassEdge: oklch(100, 0, 0, 0.75),
  shadow: oklch(32, 0.06, 285, 0.2),
  glyph: oklch(26, 0.03, 275),
} as const;

const { width: W, height: H } = shareImageSize;
const menuBarHeight = 60;
/** The glass window, in picture coordinates. */
const win = { x: 64, y: 104, width: 1072, height: 466 } as const;

/** The wallpaper's grain (.grain in base.css), one tile for the whole picture. */
const grain = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 -.45'/></filter><rect width='${W}' height='${H}' filter='url(#n)'/></svg>`,
)}`;

type Lch = readonly [number, number, number];

/**
 * --blob-1 to --blob-4: centre and radius in picture coordinates, placed as the top
 * of the desktop shows them at this size (.b2 to .b4, .b9 in base.css): coral top
 * left, blue top right, yellow low in the middle, mint on the right.
 */
const blobs: readonly { lch: Lch; x: number; y: number; r: number }[] = [
  { lch: day.blobs[0], x: 40, y: 140, r: 560 },
  { lch: day.blobs[1], x: 1260, y: 160, r: 560 },
  { lch: day.blobs[2], x: 520, y: 700, r: 420 },
  { lch: day.blobs[3], x: 1060, y: 520, r: 300 },
];

/**
 * Wall colour and blobs, shifted by (x, y). Behind the glass it stands in for the
 * backdrop blur: the blobs are soft already, only the grain has to stay outside.
 */
function Wallpaper({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: -x,
        top: -y,
        width: W,
        height: H,
        display: "flex",
        backgroundColor: day.wall,
        backgroundImage: blobs
          .map(({ lch: [l, c, h], x: bx, y: by, r }) => {
            const stop = (a: number) => oklch(l, c, h, a);
            return `radial-gradient(circle ${r}px at ${bx}px ${by}px, ${stop(1)} 0%, ${stop(0.5)} 50%, ${stop(0)} 100%)`;
          })
          .join(", "),
      }}
    />
  );
}

/** The clay logo blob with the monogram (.logo-blob, .boot-blob). */
function LogoBlob({ color, size }: { color: string; size: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size * 1.08,
        height: size,
        borderRadius: "46% 54% 50% 50% / 54% 48% 52% 46%",
        background: color,
        color: day.glyph,
        fontFamily: "Bricolage 800",
        fontSize: size * 0.42,
        letterSpacing: "-0.05em",
        boxShadow: `inset ${size * 0.08}px ${size * 0.08}px ${size * 0.14}px rgba(255, 255, 255, 0.45), inset -${size * 0.1}px -${size * 0.11}px ${size * 0.18}px rgba(40, 30, 60, 0.22), 0 ${size * 0.2}px ${size * 0.34}px -${size * 0.16}px ${day.shadow}`,
      }}
    >
      {site.monogram}
    </div>
  );
}

export interface ShareImage {
  /** Window title bar, left. */
  windowTitle: string;
  /** Window title bar, right. */
  windowMeta: string;
  /** Large heading in the window. */
  title: string;
  /** Existing text under the heading (description, teaser). */
  text: string;
  /** Clay colour of the window dot and the big blob. */
  color: ClayColor;
}

const row = {
  display: "flex",
  alignItems: "center",
  gap: 14,
  fontSize: 24,
} as const;

/**
 * Satori writes a 32-bit PNG: with the grain that is about 720 KB, more than link
 * previews like to fetch (HOME-71). The grain is noise, which PNG cannot compress and
 * a 256-colour palette turns into dither blotches on the glass. A JPEG without chroma
 * subsampling keeps text edges and gradients clean at about a sixth of the size.
 */
async function compress(
  image: ImageResponse,
): Promise<Uint8Array<ArrayBuffer>> {
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer()))
    .flatten()
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return new Uint8Array(jpeg);
}

/**
 * The JPEG of a share image. Cached: the pages' metadata hashes it while they are
 * prerendered, and an image route renders it outside a request.
 */
async function shareImageJpeg(
  image: ShareImage,
): Promise<Uint8Array<ArrayBuffer>> {
  "use cache";
  return compress(drawShareImage(image));
}

/** The share image as the response of its image route. */
export async function renderShareImage(image: ShareImage): Promise<Response> {
  return new Response(await shareImageJpeg(image), {
    headers: { "content-type": shareImageType },
  });
}

/**
 * The metadata for generateImageMetadata. Its id, a hash of the rendered JPEG, is part of
 * the image's URL, so a changed picture gets a new URL and link previews that cache by
 * URL (LinkedIn, WhatsApp, X) fetch it again (HOME-118). The query Next appends hashes
 * only the route file, which stays the same when the picture changes here.
 */
export async function shareImageMetadata(image: ShareImage, alt: string) {
  return [
    {
      id: await shareImageId(image),
      alt,
      size: shareImageSize,
      contentType: shareImageType,
    },
  ];
}

/** The id of a share image: the first 16 hex digits of the SHA-256 of its JPEG. */
export async function shareImageId(image: ShareImage): Promise<string> {
  return createHash("sha256")
    .update(await shareImageJpeg(image))
    .digest("hex")
    .slice(0, 16);
}

function drawShareImage({
  windowTitle,
  windowMeta,
  title,
  text,
  color,
}: ShareImage): ImageResponse {
  const accent = clay[color];
  return new ImageResponse(
    <div
      style={{
        position: "relative",
        display: "flex",
        width: W,
        height: H,
        fontFamily: "Instrument",
        color: day.ink,
      }}
    >
      <Wallpaper />
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws a plain <img> */}
      <img
        src={grain}
        width={W}
        height={H}
        alt=""
        style={{ position: "absolute", left: 0, top: 0, opacity: 0.28 }}
      />

      {/* Menu bar: glass over the wallpaper, without grain like the blurred original. */}
      <div
        style={{
          ...row,
          position: "absolute",
          left: 0,
          top: 0,
          width: W,
          height: menuBarHeight,
          padding: "0 28px",
          overflow: "hidden",
          borderBottom: `1.5px solid ${day.glassEdge}`,
        }}
      >
        <Wallpaper />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: W,
            height: menuBarHeight,
            background: day.glassStrong,
          }}
        />
        <LogoBlob color={clay.coral} size={38} />
        <div
          style={{ display: "flex", fontFamily: "Bricolage", fontSize: 26 }}
        >{`${site.osName} ${site.osVersion}`}</div>
        <div style={{ display: "flex", marginLeft: "auto", color: day.ink2 }}>
          {site.city}
        </div>
      </div>

      {/* Window */}
      <div
        style={{
          position: "absolute",
          left: win.x,
          top: win.y,
          width: win.width,
          height: win.height,
          display: "flex",
          flexDirection: "column",
          borderRadius: 28,
          border: `1.5px solid ${day.glassEdge}`,
          boxShadow: `0 30px 60px -24px ${day.shadow}`,
          overflow: "hidden",
        }}
      >
        <Wallpaper x={win.x} y={win.y} />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: win.width,
            height: win.height,
            background: day.glassStrong,
          }}
        />
        <div
          style={{
            ...row,
            height: 64,
            padding: "0 28px",
            background: day.glassStrong,
            borderBottom: `1.5px solid ${day.line}`,
          }}
        >
          <div
            style={{
              display: "flex",
              width: 20,
              height: 20,
              borderRadius: 10,
              background: accent,
            }}
          />
          <div
            style={{ display: "flex", fontFamily: "Bricolage", fontSize: 26 }}
          >
            {windowTitle}
          </div>
          <div style={{ display: "flex", marginLeft: "auto", color: day.ink2 }}>
            {windowMeta}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            padding: "0 56px",
            gap: 48,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              gap: 26,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "Bricolage",
                // Post titles run longer than project names (blog, docs/adr/0009).
                fontSize: title.length > 40 ? 60 : title.length > 14 ? 84 : 104,
                lineHeight: 0.95,
                letterSpacing: "-0.035em",
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "block",
                fontSize: 27,
                lineHeight: 1.4,
                color: day.ink2,
                lineClamp: 4,
              }}
            >
              {text}
            </div>
          </div>
          <LogoBlob color={accent} size={190} />
        </div>
      </div>
    </div>,
    {
      ...shareImageSize,
      fonts: [
        { name: "Bricolage", data: display, weight: 700, style: "normal" },
        {
          name: "Bricolage 800",
          data: display800,
          weight: 800,
          style: "normal",
        },
        { name: "Instrument", data: body, weight: 500, style: "normal" },
      ],
    },
  );
}
