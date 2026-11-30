"use client";

import { useEffect, useId, useRef, useState } from "react";

import { cvPdf, site } from "@/config/site";
import { isPlaceholder } from "@/lib/content/placeholder";
import {
  buildReport,
  EMPTY,
  entryCount,
  moveSelection,
  REPORT_GROUPS,
  typeAhead,
  type ReportSection,
} from "@/lib/systembericht/report";

import { FloatingWindow } from "./FloatingWindow";

const REPORT = buildReport();
const LABELS = REPORT.map((c) => c.label);
/** Letters typed within this time form one type-ahead prefix, like a native list. */
const TYPE_AHEAD_MS = 600;

function Value({ text }: { text: string }) {
  return isPlaceholder(text) ? <span className="ph">{text}</span> : <>{text}</>;
}

function Section({ section, id }: { section: ReportSection; id: string }) {
  const title = section.title ? (
    <h4 className="rep-sh" id={id}>
      {section.title}
    </h4>
  ) : null;
  if (section.kind === "specs") {
    return (
      <>
        {title}
        <dl className="rep-specs">
          {section.rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}:</dt>
              <dd>
                <Value text={value} />
              </dd>
            </div>
          ))}
        </dl>
      </>
    );
  }
  const numeric = new Set(section.numeric);
  return (
    <>
      {title}
      <table
        className="rep-table"
        aria-labelledby={section.title ? id : undefined}
        data-cols={section.columns.length}
      >
        <thead>
          <tr>
            {section.columns.map((c, i) => (
              <th key={c} scope="col" data-num={numeric.has(i) || undefined}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {section.rows.map((row) => (
            <tr key={row.join("|")}>
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    <Value text={cell} />
                  </th>
                ) : (
                  <td
                    key={i}
                    data-label={section.columns[i]}
                    data-num={numeric.has(i) || undefined}
                    data-empty={cell === EMPTY || undefined}
                  >
                    <Value text={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/**
 * "Systembericht", opened from "Über dieses System": the CV as a system report. A
 * source list of categories on the left (a listbox: arrow keys, Home, End and
 * type-ahead), a sober table on the right, the path of the selection at the bottom and
 * "Bericht sichern", which downloads the CV as PDF. On the phone a sheet, the list a
 * row of chips above the table.
 */
export function Systembericht({
  onClose,
  leaving,
}: {
  onClose(): void;
  leaving: boolean;
}) {
  const [index, setIndex] = useState(0);
  const uid = useId();
  const options = useRef<(HTMLDivElement | null)[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const category = REPORT[index]!;
  const count = entryCount(category);

  function select(next: number, focus: boolean) {
    setIndex(next);
    const el = options.current[next];
    if (focus) el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // A new category starts at its top, like a fresh page.
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
  }, [index]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const moved = moveSelection(e.key, index, REPORT.length);
    if (moved !== null) {
      e.preventDefault();
      if (moved !== index) select(moved, true);
      return;
    }
    if (e.key.length === 1 && e.key !== " ") {
      const now = e.timeStamp;
      const t = typed.current;
      t.text = now - t.at > TYPE_AHEAD_MS ? e.key : t.text + e.key;
      t.at = now;
      const hit = typeAhead(LABELS, index, t.text);
      if (hit !== null) {
        e.preventDefault();
        if (hit !== index) select(hit, true);
      }
    }
  }

  const optionId = (i: number) => `${uid}-o${i}`;
  const panelId = `${uid}-panel`;
  const headingId = `${uid}-h`;

  return (
    <FloatingWindow
      id="bericht"
      group={null}
      title="Systembericht"
      meta={site.owner}
      width={880}
      className="fwin-bericht"
      bodyClassName="rep"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
      returnFocusTo=".pill"
    >
      <div
        className="rep-side"
        role="listbox"
        aria-label="Kategorien"
        aria-controls={panelId}
        onKeyDown={onKeyDown}
      >
        {REPORT_GROUPS.map((group) => {
          const groupId = `${uid}-g-${group}`;
          return (
            <div
              key={group}
              className="rep-group"
              role="group"
              aria-labelledby={groupId}
            >
              <span className="rep-gh" id={groupId} role="presentation">
                {group}
              </span>
              {REPORT.map((c, i) =>
                c.group === group ? (
                  <div
                    key={c.id}
                    ref={(el) => {
                      options.current[i] = el;
                    }}
                    id={optionId(i)}
                    className="rep-opt"
                    role="option"
                    aria-selected={i === index}
                    tabIndex={i === index ? 0 : -1}
                    data-cat={c.id}
                    onClick={() => select(i, true)}
                  >
                    {c.label}
                  </div>
                ) : null,
              )}
            </div>
          );
        })}
      </div>

      <div
        ref={panel}
        className="rep-main"
        id={panelId}
        role="region"
        aria-labelledby={headingId}
        tabIndex={0}
      >
        <div className="rep-head">
          <h3 className="rep-h" id={headingId}>
            {category.label}
          </h3>
          {count > 0 ? (
            <p className="rep-count">
              {count} {count === 1 ? "Eintrag" : "Einträge"}
            </p>
          ) : null}
        </div>
        {category.sections.map((s, i) => (
          <Section
            key={`${category.id}-${i}`}
            section={s}
            id={`${uid}-${category.id}-${i}`}
          />
        ))}
      </div>

      <div className="rep-foot">
        <p className="rep-path" aria-hidden="true">
          <span>{site.owner}</span>
          <span>{category.group}</span>
          <span>{category.label}</span>
        </p>
        <a
          className="btn btn-ghost btn-s rep-save"
          href={cvPdf.de}
          download
          type="application/pdf"
        >
          Bericht sichern<span className="sr-only"> (Lebenslauf, PDF)</span>
        </a>
      </div>
    </FloatingWindow>
  );
}
