import type { CSSProperties } from "react";

// The wallpaper: soft colour blobs across the whole page, grain on top, stars at night.
// Purely decorative. Colours follow the day phase through CSS custom properties.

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

export function Wallpaper() {
  return (
    <>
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
      <div className="wall-fx" aria-hidden="true">
        <div className="blob b1" />
        <div className="grain" />
      </div>
    </>
  );
}
