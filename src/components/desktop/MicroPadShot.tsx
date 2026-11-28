"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";

/** micro-pad render with a toggle to the exploded view. */
export function MicroPadShot({
  src,
  exploded,
  alt,
  sizes,
}: {
  src: StaticImageData;
  exploded: StaticImageData;
  alt: string;
  sizes: string;
}) {
  const [on, setOn] = useState(false);
  return (
    <figure
      className={on ? "shot shot-render is-exploded" : "shot shot-render"}
    >
      <Image className="pad-a" src={src} alt={alt} sizes={sizes} />
      <Image className="pad-b" src={exploded} alt="" sizes={sizes} />
      <button
        className="explode"
        type="button"
        aria-pressed={on}
        onClick={() => setOn(!on)}
      >
        Explosionsansicht
      </button>
    </figure>
  );
}
