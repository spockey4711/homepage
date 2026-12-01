"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import type { DockGroup } from "@/lib/os/windows";
import { useShellCapabilities } from "@/shells/active-shell";

import { CatSeat } from "./Cat";
import { focusOrigin } from "./focus-origin";
import { LegalLine } from "./LegalLine";
import { useShell } from "./os-context";
import { useWindow } from "./use-window";

export interface FloatingWindowProps {
  id: string;
  group: DockGroup | null;
  order?: number;
  title: string;
  meta?: ReactNode;
  /** Max width in px. */
  width?: number;
  className?: string;
  bodyClassName?: string;
  /**
   * The body scrolls long reading text that may hold no link or button (a case study):
   * it becomes a focusable region named like the window (`labelledBy` or the title),
   * so the keyboard can scroll it.
   */
  scrollRegion?: boolean;
  onClose(): void;
  closeLabel?: string;
  /** Extra custom properties, e.g. the project colour as --dot. */
  style?: CSSProperties;
  /**
   * Modal where the shell has `modalWindows` (mobile): the page and the shell chrome
   * become inert and the page stops scrolling while the window is open.
   */
  modal?: boolean;
  /**
   * Where focus goes on close when the element that opened the window is gone or hidden
   * (e.g. a row of the closed Wohin panel), as a selector.
   */
  returnFocusTo?: string;
  /**
   * A bottom sheet where the shell has `modalWindows`: anchored to the bottom over a
   * scrim that closes it on tap.
   */
  sheet?: boolean;
  /** Playing its closing animation; it unmounts afterwards. */
  leaving?: boolean;
  /**
   * Id of a heading in the body that names the window better than the bar's title
   * (a case study: "Case Study" in the bar, the project as its title). It labels the
   * dialog and takes focus on open; it needs `tabIndex={-1}`.
   */
  labelledBy?: string;
  children: ReactNode;
}

/** Everything outside the desk's windows that a modal window locks. */
const INERT_WHEN_MODAL = ["#main", ".shell-mobile", ".foot"];

/** Modal windows open right now; the page stays locked while any is. */
let modalCount = 0;

function lockPage(lock: boolean) {
  for (const s of INERT_WHEN_MODAL)
    for (const el of document.querySelectorAll<HTMLElement>(s)) el.inert = lock;
  // Own class, not "is-locked": the Wohin panel releases that one a moment after it
  // hands over to a case study.
  document.documentElement.classList.toggle("has-modal", lock);
}

/**
 * A window that opens on top of the desktop (case study, trash, browser, system info).
 * Non-modal like a real OS window on the desktop: the desktop and the dock stay usable
 * (`modal` makes it modal where the shell asks for that). Focus moves into it on open
 * and back to where it came from on close; Escape closes it.
 */
export function FloatingWindow({
  id,
  group,
  order = 100,
  title,
  meta,
  width,
  className,
  bodyClassName,
  scrollRegion,
  onClose,
  closeLabel,
  style: extraStyle,
  modal = false,
  returnFocusTo,
  sheet = false,
  leaving = false,
  labelledBy,
  children,
}: FloatingWindowProps) {
  const ref = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const win = useWindow({ id, group, order, initialZ: 30 }, ref);
  const { catOn, openApps, closeApp } = useShell();
  const router = useRouter();
  const { modalWindows } = useShellCapabilities();
  const isModal = modal && modalWindows;
  const { raise } = win;
  const titleId = `${id}-title`;

  // Declared before the focus effect: on close the page is usable again before focus
  // goes back to it.
  useEffect(() => {
    if (!isModal) return;
    // Counted: one sheet may hand over to the next (Über dieses System to the
    // Systembericht), and the leaving one must not unlock the page under the new one.
    if (modalCount++ === 0) lockPage(true);
    return () => {
      if (--modalCount === 0) lockPage(false);
    };
  }, [isModal]);

  // Open on top of everything else and take focus; give it back on close.
  useEffect(() => {
    // Not document.activeElement: the sheet may already have blurred the opener it
    // hides (the mobile pill).
    const opener = focusOrigin();
    const name = labelledBy ? document.getElementById(labelledBy) : null;
    (name ?? titleRef.current)?.focus({ preventScroll: true });
    const self = ref.current;
    return () => {
      // Focus already moved on into another window (a sheet handing over to the
      // next): leave it there.
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        !self?.contains(active) &&
        active.closest('[role="dialog"]')
      )
        return;
      const target =
        // Safari does not focus a tapped link: then the opener is unknown.
        opener && opener.isConnected && opener.getClientRects().length > 0
          ? opener
          : returnFocusTo
            ? document.querySelector<HTMLElement>(returnFocusTo)
            : null;
      target?.focus({ preventScroll: true });
    };
    // Only on open and close; the selector of a window does not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => raise(), [raise]);

  const style = {
    ...extraStyle,
    "--z": win.z,
    "--dx": `${win.dx}px`,
    "--dy": `${win.dy}px`,
    ...(width ? { "--fw": `${width}px` } : {}),
  } as CSSProperties;

  const isSheet = sheet && modalWindows;

  return (
    <>
      {isSheet ? (
        <div
          className="fwin-scrim"
          data-leaving={leaving ? "" : undefined}
          aria-hidden="true"
          onClick={onClose}
        />
      ) : null}
      <section
        ref={ref}
        role="dialog"
        // Safari does not focus a clicked button: focus would fall to <body>, out of
        // reach of the Escape handler below. As the nearest focusable ancestor, the
        // window takes it instead (and so does a click on its empty areas elsewhere).
        tabIndex={-1}
        aria-modal={isModal || undefined}
        aria-labelledby={labelledBy ?? titleId}
        data-win={id}
        data-opening=""
        data-leaving={leaving ? "" : undefined}
        className={[
          "win",
          "fwin",
          isSheet && "fwin-sheet",
          className,
          win.isFront && "is-front",
        ]
          .filter(Boolean)
          .join(" ")}
        style={style}
        onPointerDown={win.raise}
        onFocus={win.raise}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget)
            e.currentTarget.removeAttribute("data-opening");
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <div className="win-bar" {...win.barHandlers}>
          <button className="shade shade-x" type="button" onClick={onClose}>
            <span className="sr-only">
              {closeLabel ?? `${title} schließen`}
            </span>
          </button>
          <h2 className="win-title" id={titleId} ref={titleRef} tabIndex={-1}>
            {title}
          </h2>
          <span className="grip" aria-hidden="true" />
          {meta ? <span className="win-meta">{meta}</span> : null}
          <CatSeat taken={catOn === id} />
        </div>
        <div
          className={["fwin-body", bodyClassName].filter(Boolean).join(" ")}
          {...(scrollRegion
            ? {
                role: "region",
                "aria-labelledby": labelledBy ?? titleId,
                tabIndex: 0,
              }
            : {})}
        >
          {children}
          {/* On the phone the footer is inert under a modal window: its legal links
              come along to the end of the window (QUALITAET.md, B3). */}
          {isModal ? (
            <LegalLine
              className="fwin-legal"
              onFollow={(href, e) => {
                // An app's sheet hands its history entry to the page, like a link out
                // of the trash; a route's window (case study) goes with the route.
                const app = openApps.find((a) => a === id);
                if (!app) return;
                e.preventDefault();
                closeApp(app, { release: true });
                router.replace(href);
              }}
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
