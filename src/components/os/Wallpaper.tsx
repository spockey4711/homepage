import type { CSSProperties } from "react";

// The wallpaper: soft colour blobs across the whole page, grain on top, stars at night.
// Purely decorative. Colours follow the day phase through CSS custom properties.
// Two layers: one fixed to the viewport (the blob that follows the mouse, the grain) and
// one as long as the page.

const STARS: readonly [number, number, number][] = [
  [6, 9, 1.6],
  [18, 22, 1.1],
  [27, 6, 1.3],
  [39, 15, 1],
  [47, 4, 1.5],
  [58, 19, 1.2],
  [66, 8, 1],
  [74, 24, 1.4],
  [83, 11, 1.1],
  [92, 5, 1.6],
  [12, 38, 1],
  [34, 31, 1.2],
  [52, 34, 0.9],
  [71, 40, 1.1],
  [88, 33, 1.3],
  [96, 45, 0.9],
  [4, 52, 1.1],
  [62, 50, 1],
];

/**
 * The page-long layer. Its blobs sit at percentages of the page height, so the layout
 * renders it last in the static shell (HOME-151): a browser that paints a page still
 * arriving in parts (slow connection, cold server) would paint them at the height of
 * that part, and they would jump once the rest came (CLS up to 1, HOME-124, HOME-145).
 * Rendered last, they appear once the page has its height and never move.
 */
export function Wallpaper() {
  return (
    <div className="wall" aria-hidden="true">
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="blob b4" />
      <div className="blob b5" />
      <div className="blob b6" />
      <div className="blob b7" />
      <div className="blob b8" />
      <div className="blob b9" />
      <div className="stars">
        {STARS.map(([x, y, r]) => (
          <span
            key={`${x}-${y}`}
            className="star"
            style={{ left: `${x}%`, top: `${y}%`, "--s": r } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

/** The layer fixed to the viewport: independent of the page height, so first. */
export function WallpaperFx() {
  return (
    <div className="wall-fx" aria-hidden="true">
      <div className="blob b1" />
      <div className="grain" />
    </div>
  );
}
