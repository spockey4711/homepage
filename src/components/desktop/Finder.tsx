"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Glyph } from "@/components/os/icons";
import { FOLDERS, type FinderEntry, type Folder } from "@/content/projects";
import { zeitVersions } from "@/content/zeitmaschine";
import { OPEN_FOLDER_EVENT } from "@/lib/os/finder";

import { DemoLink } from "./DemoLink";

type Filter = Folder | "alle";

function EntryName({ e }: { e: FinderEntry }) {
  if (e.caseStudy)
    return (
      <Link href={`/projekte/${e.caseStudy}`} scroll={false}>
        {e.name}
      </Link>
    );
  if (e.demo) return <DemoLink id={e.demo}>{e.name}</DemoLink>;
  const href = e.live ?? e.repo;
  return href ? <a href={href}>{e.name}</a> : <>{e.name}</>;
}

/** The project folder: two folders, "fertig" and "archiv". */
export function Finder({ entries }: { entries: readonly FinderEntry[] }) {
  const [filter, setFilter] = useState<Filter>("alle");
  /** Mobile: the one folder that is unfolded; all folded at first. */
  const [open, setOpen] = useState<Folder | null>(null);
  const count = (f: Filter) =>
    f === "alle"
      ? entries.length
      : entries.filter((e) => e.folder === f).length;

  function toggle(folder: Folder) {
    const next = open === folder ? null : folder;
    setOpen(next);
    if (next) setFilter(next);
  }

  useEffect(() => {
    function onOpen(e: Event) {
      const folder = (e as CustomEvent<Folder>).detail;
      setOpen(folder);
      setFilter(folder);
    }
    window.addEventListener(OPEN_FOLDER_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_FOLDER_EVENT, onOpen);
  }, []);

  return (
    <div className="finder" data-open={open ?? undefined}>
      {/* Mobile slot: folders as tiles that unfold their list, and the time machine. */}
      <ul className="f-tiles only-mobile" aria-label="Ordner und Programme">
        {FOLDERS.map((f) => (
          <li key={f}>
            <button
              type="button"
              className="f-tile"
              aria-expanded={open === f}
              aria-controls="finder-list"
              onClick={() => toggle(f)}
            >
              <span className={`fold-ico fold-${f}`} aria-hidden="true" />
              <span className="f-l">{f}</span>{" "}
              <span className="f-n">
                {count(f)}
                <span className="sr-only"> Projekte</span>
              </span>
            </button>
          </li>
        ))}
        <li>
          {/* Named by its content, not aria-label, so the visible words stay in
              the name (WCAG 2.5.3). Visible and spoken parts are separate: a
              comma between two of the tile's blocks would get a space before it. */}
          <Link className="f-tile" href="/zeitmaschine">
            <span className="ico f-web" aria-hidden="true">
              <Glyph name="browser" />
            </span>
            <span className="f-l" aria-hidden="true">
              Zeitmaschine
            </span>
            <span className="f-n" aria-hidden="true">
              {zeitVersions.length}
            </span>
            <span className="sr-only">
              {`Zeitmaschine, ${zeitVersions.length} Versionen`}
            </span>
          </Link>
        </li>
      </ul>
      <nav className="f-side" aria-label="Ordner filtern">
        {(["alle", ...FOLDERS] as const).map((f) => (
          <button
            key={f}
            type="button"
            className="f-btn"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            <span className={`fold fold-${f}`} aria-hidden="true" />
            {f === "alle" ? "Alle" : f}
            <span className="f-n">{count(f)}</span>
          </button>
        ))}
      </nav>
      <div className="f-main" id="finder-list">
        <div className="f-head" aria-hidden="true">
          <span>Name</span>
          <span>Stack</span>
          <span>Jahr</span>
          <span />
        </div>
        {FOLDERS.map((folder) => (
          <section
            key={folder}
            className="f-group"
            aria-labelledby={`fg-${folder}`}
            hidden={filter !== "alle" && filter !== folder}
          >
            <h3 className="f-gh" id={`fg-${folder}`}>
              <span className={`fold fold-${folder}`} aria-hidden="true" />
              {folder}
            </h3>
            <ul className="f-list">
              {entries
                .filter((e) => e.folder === folder)
                .map((e) => (
                  <li key={e.name}>
                    <span className="f-name">
                      <EntryName e={e} />
                    </span>
                    <span className="f-stack">{e.stack}</span>
                    <span className="f-year">{e.year}</span>
                    <span className="f-flag">
                      {e.live && e.caseStudy ? (
                        <a className="f-live" href={e.live}>
                          live
                          <span className="sr-only">
                            : {e.live.replace(/^https:\/\//, "")}
                          </span>
                        </a>
                      ) : e.live ? (
                        <span className="f-live">live</span>
                      ) : null}
                      {e.caseStudy ? (
                        <span className="f-cs">Case Study</span>
                      ) : null}
                      {e.team ? <span className="f-team">Team</span> : null}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
