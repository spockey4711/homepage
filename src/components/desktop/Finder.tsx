"use client";

import Link from "next/link";
import { useState } from "react";

import { FOLDERS, type FinderEntry, type Folder } from "@/content/projects";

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
  const count = (f: Filter) =>
    f === "alle"
      ? entries.length
      : entries.filter((e) => e.folder === f).length;

  return (
    <div className="finder">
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
      <div className="f-main">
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
