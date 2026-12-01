"use client";

import { useRouter } from "next/navigation";
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";

import { FloatingWindow } from "@/components/os/FloatingWindow";
import { HidePill, RouteStyle } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import {
  clearCaseOrigin,
  closeToCard,
  INSTANT_ATTR,
} from "@/lib/os/case-origin";

/**
 * A case study opened from the page: a window over the running OS on the desktop, a
 * modal full-screen view on mobile that grows out of its card (docs/MOBIL-FEINPLANUNG.md,
 * 5). Closing goes back, so Back leads to the page underneath, which never unmounted.
 * Bar and title as on the full page: "Case Study" in the bar, the project's name as the
 * title in the body, which names the dialog.
 */
export function CaseStudyOverlay({
  slug,
  name,
  meta,
  titleId,
  color,
  children,
}: {
  slug: string;
  name: string;
  /** Right end of the title bar, as on the full page. */
  meta: string;
  /** Id of the case study's title in `children`. */
  titleId: string;
  /** Clay colour of the project, for the dot on the tab. */
  color: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const backRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const card = `[data-win="${slug}"]`;

  useLayoutEffect(() => {
    const win = backRef.current?.closest<HTMLElement>(".fwin");
    if (!win) return;
    // Restored by Back or Forward: no animation of our own.
    if (document.documentElement.hasAttribute(INSTANT_ATTR))
      win.setAttribute("data-instant", "");
    const onScroll = () =>
      win.classList.toggle("is-scrolled", win.scrollTop > 8);
    const onEnd = (e: AnimationEvent) => {
      if (e.target === win) clearCaseOrigin();
    };
    win.addEventListener("scroll", onScroll, { passive: true });
    win.addEventListener("animationend", onEnd);
    return () => {
      win.removeEventListener("scroll", onScroll);
      win.removeEventListener("animationend", onEnd);
    };
  }, []);

  function back() {
    if (closing.current) return;
    closing.current = true;
    closeToCard(
      backRef.current?.closest<HTMLElement>(".fwin") ?? null,
      document.querySelector(card),
      () => router.back(),
    );
  }

  return (
    <FloatingWindow
      id={`case-${slug}`}
      group="arbeit"
      order={10}
      title="Case Study"
      meta={meta}
      labelledBy={titleId}
      // As wide as the full page's window (pages.css).
      width={880}
      className="fwin-case"
      bodyClassName="cs-scroll"
      scrollRegion
      style={{ "--dot": `var(--clay-${color})` } as CSSProperties}
      modal
      returnFocusTo={`${card} .case-link`}
      onClose={() => router.back()}
      closeLabel={`Case Study ${name} schließen`}
    >
      <SpaceLabel label={`Arbeit / ${name}`} />
      <HidePill />
      {/* The body is a focusable scroll region: its ring sits inside, the window would
          clip it outside. Only while a case study is open, so off the start page's CSS. */}
      <RouteStyle css=".cs-scroll:focus-visible { outline-offset: -3px; box-shadow: none; }" />
      {children}
      {/* Mobile: in place of the ywOS pill while the case study is open. */}
      <button
        ref={backRef}
        type="button"
        className="cs-back only-mobile"
        onClick={back}
      >
        Zurück
      </button>
    </FloatingWindow>
  );
}
