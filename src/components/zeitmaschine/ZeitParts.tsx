import { getImageProps } from "next/image";

import { Text } from "@/components/content/Text";
import { osLabel, site } from "@/config/site";
import type { ZeitShot, ZeitVersion } from "@/content/zeitmaschine";
import { SHELL_MEDIA } from "@/shells/config";

// Pieces of the time machine shared by the window over the desktop (client) and the
// page /zeitmaschine (server). No hooks here, so both can render them.

/** Desktop shot where the desktop shell applies, the mobile shot everywhere else. */
function ZeitPicture({
  alt,
  desktop,
  mobile,
  eager,
}: {
  alt: string;
  desktop: ZeitShot;
  mobile: ZeitShot;
  eager: boolean;
}) {
  const common = {
    alt,
    unoptimized: true,
    sizes: "100vw",
    loading: eager ? "eager" : "lazy",
  } as const;
  const { props: d } = getImageProps({ ...common, ...desktop });
  const { props: m } = getImageProps({ ...common, ...mobile });
  return (
    <picture className="zm-shot">
      <source
        media={SHELL_MEDIA.desktop}
        srcSet={d.src}
        width={d.width}
        height={d.height}
      />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- props from getImageProps, alt included */}
      <img {...m} />
    </picture>
  );
}

/** "Du bist gerade hier": the version the visitor is looking at. */
function ZeitHere() {
  return (
    <div className="zm-here">
      <span
        className="logo-blob zm-here-logo"
        data-mono={site.monogram}
        aria-hidden="true"
      />
      <p className="zm-here-title">Du bist gerade hier</p>
      <p className="zm-here-sub">{osLabel}</p>
    </div>
  );
}

/**
 * What the screen shows. `live2001` embeds the 2001 page (our own static file, the only
 * thing ever framed); elsewhere its screenshot stands in.
 */
export function ZeitScreen({
  version: v,
  live2001,
}: {
  version: ZeitVersion;
  /** The window; the page shows a screenshot instead and loads it eagerly (its LCP). */
  live2001: boolean;
}) {
  if (v.here) return <ZeitHere />;
  if (v.page && live2001) {
    return (
      <iframe
        className="zm-frame"
        src={v.page}
        title={`yannikwuenker.de, Stand ${v.year}`}
      />
    );
  }
  if (v.shot) return <ZeitPicture {...v.shot} eager={!live2001} />;
  return null;
}

/** Facts and Yannik's line about the version. */
export function ZeitAbout({ version: v }: { version: ZeitVersion }) {
  return (
    <div className="zm-about">
      <ul className="zm-facts" aria-label="Eckdaten">
        {v.facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <Text className="zm-line">{v.line}</Text>
    </div>
  );
}

/** "live öffnen" for versions still online, "Seite öffnen" for the 2001 page. */
export function ZeitAction({
  version: v,
  newTab,
}: {
  version: ZeitVersion;
  /** The 2001 page opens in a new tab (from the window) or in this one (page). */
  newTab: boolean;
}) {
  if (v.live) {
    return (
      <a
        className="btn btn-ghost btn-s zm-act"
        href={v.live}
        target="_blank"
        rel="noopener"
      >
        live öffnen<span className="sr-only"> ({v.title}, neuer Tab)</span>
      </a>
    );
  }
  if (v.page) {
    return newTab ? (
      <a
        className="btn btn-ghost btn-s zm-act"
        href={v.page}
        target="_blank"
        rel="noopener"
      >
        Im eigenen Tab öffnen
      </a>
    ) : (
      <a className="btn btn-ghost btn-s zm-act" href={v.page}>
        Seite öffnen
      </a>
    );
  }
  return null;
}

/** The address bar: fake URL and the year. */
export function ZeitAddress({ version: v }: { version: ZeitVersion }) {
  return (
    <p className="zm-address">
      <span className="sr-only">Adresse: </span>
      <span className="zm-url">{v.url}</span>
      <span className="zm-year">
        <span className="sr-only">, Stand </span>
        {v.year}
      </span>
    </p>
  );
}
