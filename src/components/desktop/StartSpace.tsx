import { mdxComponents } from "@/components/content/mdx-components";
import { HereChip } from "@/components/os/HereChip";
import { Window } from "@/components/os/Window";
import { WerkbankChip } from "@/components/werkbank/WerkbankChip";
import { site } from "@/config/site";
import { chips } from "@/content/profile";
import { getPage } from "@/lib/content/mdx";

import { DesktopIcons } from "./DesktopIcons";
import { NameTitle } from "./NameTitle";
import { SystemMonitor } from "./SystemMonitor";

export async function StartSpace() {
  const Intro = await getPage("intro");
  return (
    <section
      className="space space-start"
      id="start"
      data-space="Home"
      data-group="start"
      aria-labelledby="name-h"
    >
      <Window
        id="welcome"
        group="start"
        order={0}
        initialZ={5}
        title="Willkommen"
        titleAs="p"
        ariaLabel="Willkommen"
        className="win-welcome"
      >
        <div className="hello">
          <HereChip />
          <NameTitle name={site.owner} id="name-h" />
          <p className="positioning">{site.positioning}</p>
          <div className="intro">
            <Intro components={mdxComponents} />
          </div>
          <ul className="chips" aria-label="Kurzinfo">
            {chips.map((c) =>
              c.live ? (
                <li key={c.text} className="chips-live">
                  <WerkbankChip text={c.text} />
                </li>
              ) : (
                <li
                  key={c.text}
                  className={c.desktopOnly ? "chip only-desktop" : "chip"}
                >
                  {c.text}
                </li>
              ),
            )}
          </ul>
          <div className="actions">
            <a className="btn btn-clay" href="#arbeit">
              Arbeit ansehen
            </a>
            <a className="btn btn-ghost" href="#kontakt">
              Kontakt
            </a>
          </div>
        </div>
      </Window>
      <SystemMonitor />
      <DesktopIcons />
    </section>
  );
}
