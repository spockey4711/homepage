import Link from "next/link";

import { HidePill } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";

export default function NotFound() {
  return (
    <main id="main" className="case-page">
      <HidePill />
      <SpaceLabel label="Nicht gefunden" />
      <article className="win case-win case-win-s" aria-labelledby="nf-title">
        <div className="win-bar">
          <p className="win-title">Fehler</p>
          <span className="grip" aria-hidden="true" />
        </div>
        <div className="win-body">
          <h1 className="cs-title" id="nf-title">
            Diese Datei gibt es nicht.
          </h1>
          <p className="legal-intro">
            Vielleicht liegt sie im Papierkorb. Auf dem Desktop ist alles
            andere.
          </p>
          <p>
            <Link className="btn btn-clay" href="/">
              Zum Desktop
            </Link>
          </p>
        </div>
      </article>
    </main>
  );
}
