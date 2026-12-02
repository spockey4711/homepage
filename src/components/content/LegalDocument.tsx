import Link from "next/link";

import { PagesCss } from "@/components/os/RouteCss";
import { HidePill } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import type { LegalPage } from "@/content/legal";

/** Impressum and Datenschutz as one readable document window. */
export function LegalDocument({ page }: { page: LegalPage }) {
  return (
    <main id="main" className="case-page legal-page">
      <PagesCss />
      <HidePill />
      <SpaceLabel label={page.title} />
      <article className="win case-win" aria-labelledby="legal-title">
        <div className="win-bar">
          <Link className="shade shade-x" href="/">
            <span className="sr-only">{page.title} schließen, zurück zum Desktop</span>
          </Link>
          <p className="win-title">{page.title.toLowerCase()}.txt</p>
          <span className="grip" aria-hidden="true" />
        </div>
        <div className="win-body legal">
          <h1 className="cs-title" id="legal-title">
            {page.title}
          </h1>
          {page.intro ? <p className="legal-intro">{page.intro}</p> : null}
          {page.sections.map((s) => (
            <section key={s.heading} aria-labelledby={`l-${slug(s.heading)}`}>
              <h2 id={`l-${slug(s.heading)}`}>{s.heading}</h2>
              {s.paragraphs?.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.address ? (
                <address>
                  {s.address.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </address>
              ) : null}
              {s.items ? (
                <ul>
                  {s.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              ) : null}
              {s.links ? (
                <p>
                  {s.links.map((l) => (
                    <a key={l.href} href={l.href}>
                      {l.label}
                    </a>
                  ))}
                </p>
              ) : null}
            </section>
          ))}
          <p className="legal-updated">Stand: {page.updated}</p>
        </div>
      </article>
    </main>
  );
}

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
