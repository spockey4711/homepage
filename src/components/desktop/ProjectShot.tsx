import Image, { getImageProps } from "next/image";
import { preload } from "react-dom";

import type { FeaturedProject } from "@/content/projects";

import { HockeyShot } from "./HockeyShot";
import { IwShot } from "./IwShot";
import { MicroPadShot } from "./MicroPadShot";

/** Picture of a project, or a drawn placeholder when there is none yet. */
export function ProjectShot({
  project,
  sizes,
  eager = false,
  preloadMedia,
}: {
  project: FeaturedProject;
  sizes: string;
  /** Load at once instead of lazily, for a shot in the first viewport. */
  eager?: boolean;
  /**
   * With `eager`: preload the shot with high priority, but only where this media query
   * matches, for a shot that is in the first viewport of one shell only. Without it,
   * React preloads every eager image for all viewports.
   */
  preloadMedia?: string;
}) {
  const shot = project.shot;
  if (!shot && project.slug === "hockey-videoanalyse") return <HockeyShot />;
  if (!shot && project.slug === "iw-patentdaten") return <IwShot />;
  if (!shot) {
    return (
      <figure className="shot shot-ph">
        <svg viewBox="0 0 400 250" aria-hidden="true">
          <rect
            x="20"
            y="20"
            width="360"
            height="210"
            rx="6"
            className="pitch"
          />
          <path
            className="pitch"
            d="M200 20v210M110 20v210M290 20v210M20 85a55 55 0 0 1 0 80M380 85a55 55 0 0 0 0 80"
          />
          <path
            className="wave"
            d="M20 182h40l4-6 4 10 4-8 4 4h30l3-5 3 7 3-3h20l2-40 3 56 3-48 3 38 3-12h6l2-44 3 60 3-50 3 40 3-8h40l4-7 4 9 4-4h60l3-5 3 7 3-2h40"
          />
          <path className="mark" d="M144 128v64M162 124v68" />
        </svg>
        <figcaption>Platzhalter, keine Bilder</figcaption>
      </figure>
    );
  }
  if (shot.kind === "render" && shot.exploded) {
    return (
      <MicroPadShot
        src={shot.src}
        exploded={shot.exploded}
        alt={shot.alt}
        sizes={sizes}
      />
    );
  }
  if (eager && preloadMedia) {
    // Same srcset and sizes as the <img>, so the browser picks the same candidate,
    // and React sees the image as preloaded and adds no second, unconditional preload.
    const { props } = getImageProps({ src: shot.src, alt: shot.alt, sizes });
    preload(props.src, {
      as: "image",
      imageSrcSet: props.srcSet,
      imageSizes: props.sizes,
      fetchPriority: "high",
      media: preloadMedia,
    });
  }
  return (
    <figure
      className={
        shot.kind === "dark"
          ? "shot shot-dark"
          : shot.kind === "render"
            ? "shot shot-render"
            : "shot"
      }
    >
      <Image
        src={shot.src}
        alt={shot.alt}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
      />
    </figure>
  );
}
