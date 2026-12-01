import Link from "next/link";
import { Fragment, type MouseEvent } from "react";

import { legalLinks } from "@/config/navigation";

/**
 * "Impressum · Datenschutz" as one small, quiet line, for places the footer does not
 * reach: the end of a modal overlay on the phone, under a demo's frame, /hallo
 * (docs/QUALITAET.md, B3: both pages one tap away from every state).
 */
export function LegalLine({
  className,
  onFollow,
}: {
  className?: string;
  /** Called on a plain click, e.g. to close the sheet the line sits in first. */
  onFollow?(href: string, event: MouseEvent<HTMLAnchorElement>): void;
}) {
  return (
    <p className={["legal-line", className].filter(Boolean).join(" ")}>
      {legalLinks.map(({ label, href }, i) => (
        <Fragment key={href}>
          {i > 0 ? (
            <span className="legal-sep" aria-hidden="true">
              ·
            </span>
          ) : null}
          <Link
            href={href}
            onClick={
              onFollow
                ? (e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                      return;
                    onFollow(href, e);
                  }
                : undefined
            }
          >
            {label}
          </Link>
        </Fragment>
      ))}
    </p>
  );
}
