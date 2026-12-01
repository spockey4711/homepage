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
        {/* One table for head and rows, so every value sits under its head. The
            roles are explicit because the shells set their own display on these
            elements, and WebKit drops a table's implicit roles when they do. */}
        <table className="f-table" role="table" aria-labelledby="dateien-h">
          <thead className="f-head" role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">
                Name
              </th>
              <th role="columnheader" scope="col">
                Stack
              </th>
              <th role="columnheader" scope="col">
                Jahr
              </th>
              {/* The chips name themselves, so the head is for screen readers. */}
              <th role="columnheader" scope="col" className="f-flag">
                <span className="sr-only">
                  [Spaltenkopf zu live, Case Study, Team, Yannik]
                </span>
              </th>
            </tr>
          </thead>
          {FOLDERS.map((folder) => (
            <tbody
              key={folder}
              className="f-group"
              role="rowgroup"
              hidden={filter !== "alle" && filter !== folder}
            >
              <tr className="f-gr" role="row">
                <th role="rowheader" scope="rowgroup" colSpan={4}>
                  <h3 className="f-gh" id={`fg-${folder}`}>
                    <span
                      className={`fold fold-${folder}`}
                      aria-hidden="true"
                    />
                    {folder}
                  </h3>
                </th>
              </tr>
              {entries
                .filter((e) => e.folder === folder)
                .map((e) => (
                  <tr key={e.name} className="f-row" role="row">
                    <th className="f-name" role="rowheader" scope="row">
                      <EntryName e={e} />
                    </th>
                    <td className="f-stack" role="cell">
                      {e.stack}
                    </td>
                    <td className="f-year" role="cell">
                      {e.year}
                    </td>
                    <td className="f-flag" role="cell">
                      {e.caseStudy ? (
                        <span className="f-cs">Case Study</span>
                      ) : null}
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
                      {e.team ? <span className="f-team">Team</span> : null}
                    </td>
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
