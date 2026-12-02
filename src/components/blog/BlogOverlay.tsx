"use client";

import { useRouter } from "next/navigation";
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";

import { FloatingWindow } from "@/components/os/FloatingWindow";
import { BlogCss } from "@/components/os/RouteCss";
import { HidePill } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import type { ClayColor } from "@/config/navigation";

/**
 * The blog opened from the OS (desktop icon, "Wohin?", Finder): a window over the
 * running desktop, a modal full screen on mobile (like a case study, docs/adr/0001).
 * List and post share one window id, so a moved window stays where it is when the
 * list gives way to a post. Closing goes back to what was under it.
 */
export function BlogOverlay({
  meta,
  color,
  label,
  width = 1000,
  children,
}: {
  /** Max width in px: room for text and margin notes by default. */
  width?: number;
  /** Right end of the title bar. */
  meta: string;
  /** Clay colour of the tab's dot on mobile. */
  color: ClayColor;
  /** Space label in the menu bar, e.g. "Blog / Titel". */
  label: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const backRef = useRef<HTMLButtonElement>(null);

  // Mobile: the tab at the top gets its blur only once text scrolls under it.
  useLayoutEffect(() => {
    const win = backRef.current?.closest<HTMLElement>(".fwin");
    const scroller = win?.querySelector<HTMLElement>(".fwin-body");
    if (!win || !scroller) return;
    const onScroll = () =>
      win.classList.toggle(
        "is-scrolled",
        Math.max(win.scrollTop, scroller.scrollTop) > 8,
      );
    win.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      win.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <FloatingWindow
      id="blog"
      group={null}
      title="Blog"
      meta={meta}
      width={width}
      className="fwin-blog"
      bodyClassName="blog-scroll"
      style={{ "--dot": `var(--clay-${color})` } as CSSProperties}
      modal
      onClose={() => router.back()}
      closeLabel="Blog schließen"
    >
      <SpaceLabel label={label} />
      <HidePill />
      <BlogCss />
      {children}
      {/* Mobile: in place of the ywOS pill while the blog is open. */}
      <button
        ref={backRef}
        type="button"
        className="cs-back only-mobile"
        onClick={() => router.back()}
      >
        Zurück
      </button>
    </FloatingWindow>
  );
}
