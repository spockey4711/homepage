import type { CSSProperties } from "react";

import { mdxComponents } from "@/components/content/mdx-components";
import { ReadMore } from "@/components/content/ReadMore";
import { Window } from "@/components/os/Window";
import { contact, type ContactLink } from "@/config/site";
import { cv, sports } from "@/content/profile";
import { getPage } from "@/lib/content/mdx";
import type { TrainingSummary } from "@/lib/training";

import { MonitorCompact } from "./MonitorCompact";

function ContactRow({ link }: { link: ContactLink }) {
  return (
    <li>
      <span className="c-k">{link.label}</span>
      {link.href ? (
        <a href={link.href}>{link.text}</a>
      ) : (
        <span className="ph">{link.text}</span>
      )}
    </li>
  );
}

export async function AboutSpace({
  training,
}: {
  training: TrainingSummary | null;
}) {
  const [About, Kontakt] = await Promise.all([
    getPage("ueber-mich"),
    getPage("kontakt"),
  ]);
  return (
    <section
      className="space space-about"
      id="ueber"
      data-space="Über mich"
      data-group="ueber"
      aria-labelledby="ueber-h"
    >
      <h2 className="space-h" id="ueber-h">
        Über mich
      </h2>
      <Window
        id="about"
        group="ueber"
        initialZ={3}
        title="ueber-mich.txt"
        titleAs="p"
        ariaLabel="Über mich"
        className="win-about"
      >
        <ReadMore className="about-text">
          <About components={mdxComponents} />
        </ReadMore>
        <h3 className="sub-h">Werdegang</h3>
        <ol className="cv">
          {cv.map((e) => (
            <li key={e.what}>
              <span className="cv-t">{e.when}</span>
              <span className="cv-w">{e.what}</span>
              {e.detail ? <span className="cv-d">{e.detail}</span> : null}
            </li>
          ))}
        </ol>
        <h3 className="sub-h">Sport</h3>
        <ul className="sport">
          {sports.map((s) => (
            <li
              key={s.name}
              className={s.paused ? "clay-chip is-paused" : "clay-chip"}
              style={{ "--c": `var(--clay-${s.color})` } as CSSProperties}
            >
              {s.name} {s.paused ? <span>pausiert</span> : null}
            </li>
          ))}
        </ul>
        {training ? <MonitorCompact summary={training} /> : null}
      </Window>
      <Window
        id="contact"
        domId="kontakt"
        group="kontakt"
        initialZ={4}
        title="Kontakt"
        titleAs="h2"
        space="Kontakt"
        className="win-contact"
      >
        <ul className="contact">
          <ContactRow link={contact.mail} />
          <ContactRow link={contact.github} />
          <ContactRow link={contact.linkedin} />
          <ContactRow link={contact.cv} />
        </ul>
        <Kontakt components={mdxComponents} />
      </Window>
    </section>
  );
}
