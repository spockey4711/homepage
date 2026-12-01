"use client";

import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";

import type { DockGroup } from "@/lib/os/windows";

import { CatSeat } from "./Cat";
import { useShell } from "./os-context";
import { useWindow } from "./use-window";

/**
 * A path as title ("~/ProgrammierProjekte") may break after its slashes, where a bar
 * lets its title wrap (the Finder card on the phone).
 */
function PathBreaks({ title }: { title: string }) {
  return title.split("/").map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? (
        <>
          /<wbr />
        </>
      ) : null}
      {part}
    </Fragment>
  ));
}

export interface WindowProps {
  /** Window manager id, also data-win. */
  id: string;
  group: DockGroup | null;
  order?: number;
  initialZ: number;
  title: string;
  /** Heading level of the title; "p" when the window is labelled otherwise. */
  titleAs?: "h2" | "h3" | "p";
  /** Accessible name when the title is not a heading (e.g. a file name). */
  ariaLabel?: string;
  meta?: ReactNode;
  className?: string;
  /** Extra custom properties, e.g. the project colour as --dot. */
  style?: CSSProperties;
  /** DOM id, e.g. an anchor like "kontakt". */
  domId?: string;
  bodyClassName?: string;
  /** Marks the window itself as a place for the scroll spy (menu bar label). */
  space?: string;
  children: ReactNode;
}

/** A window that lives on a desktop. Content is passed in from server components. */
export function Window({
  id,
  group,
  order = 0,
  initialZ,
  title,
  titleAs = "h3",
  ariaLabel,
  meta,
  className,
  style: extraStyle,
  domId,
  bodyClassName,
  space,
  children,
}: WindowProps) {
  const ref = useRef<HTMLElement>(null);
  const win = useWindow({ id, group, order, initialZ }, ref);
  const { catOn } = useShell();
  const Title = titleAs;
  const titleId = `${id}-title`;
  const bodyId = `${id}-body`;
  const isHeading = titleAs !== "p";

  const style = {
    ...extraStyle,
    "--z": win.z,
    "--dx": `${win.dx}px`,
    "--dy": `${win.dy}px`,
  } as CSSProperties;

  return (
    <article
      ref={ref}
      id={domId}
      data-win={id}
      data-space={space}
      data-group={space ? (group ?? undefined) : undefined}
      className={[
        "win",
        className,
        win.isFront && "is-front",
        win.shaded && "is-shaded",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      aria-labelledby={isHeading ? titleId : undefined}
      aria-label={isHeading ? undefined : (ariaLabel ?? title)}
      onPointerDown={win.raise}
      onFocus={win.raise}
    >
      <div
        className="win-bar"
        {...win.barHandlers}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest("button, a"))
            win.toggleShade();
        }}
      >
        <button
          className="shade"
          type="button"
          aria-expanded={!win.shaded}
          aria-controls={bodyId}
          onClick={win.toggleShade}
        >
          <span className="sr-only">
            {`Fenster ${ariaLabel ?? title} ${win.shaded ? "ausklappen" : "einklappen"}`}
          </span>
        </button>
        <Title className="win-title" id={titleId}>
          <PathBreaks title={title} />
        </Title>
        <span className="grip" aria-hidden="true" />
        {/* With a meta the seat is in it: on the phone the meta is the card's tab. */}
        {meta ? (
          <span className="win-meta">
            {meta}
            <CatSeat taken={catOn === id} />
          </span>
        ) : (
          <CatSeat taken={catOn === id} />
        )}
      </div>
      <div
        className={["win-body", bodyClassName].filter(Boolean).join(" ")}
        id={bodyId}
        inert={win.shaded}
      >
        {children}
      </div>
    </article>
  );
}
