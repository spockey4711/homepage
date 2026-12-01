import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { Glyph, type IconName } from "@/components/os/icons";
import { contact } from "@/config/site";
import { BLOG_COLOR } from "@/content/blog";
import { trashItems } from "@/content/profile";
import { fuelivoAppIcon } from "@/content/projects";
import { zeitVersions } from "@/content/zeitmaschine";

import { AppLauncher } from "./AppLauncher";

function Clay({
  name,
  color,
  ink = false,
}: {
  name: IconName;
  color: string;
  ink?: boolean;
}) {
  return (
    <span
      className={ink ? "ico ico-ink" : "ico"}
      style={{ "--c": `var(--clay-${color})` } as CSSProperties}
    >
      <Glyph name={name} />
    </span>
  );
}

/** The trash as a clay icon with its count; also at the end of the mobile page. */
export function TrashLauncher({ className }: { className?: string }) {
  return (
    <AppLauncher
      app="trash"
      label={`Papierkorb, ${trashItems.length} Objekte`}
      className={["icon-trash", className].filter(Boolean).join(" ")}
    >
      <span
        className="ico"
        style={{ "--c": "var(--clay-sand)" } as CSSProperties}
      >
        <Glyph name="trash" />
        <span className="badge" data-n={trashItems.length} aria-hidden="true" />
      </span>
      <span className="icon-l" aria-hidden="true">
        Papierkorb
      </span>
    </AppLauncher>
  );
}

const zeitLabel = `Zeitmaschine, ${zeitVersions.length} Versionen dieser Seite`;

/** Desktop icons, a column on the right (desktop only; mobile shows the trash in the footer). */
export function DesktopIcons() {
  return (
    <ul className="icons" aria-label="Schnellzugriff">
      <li>
        <a
          className="icon"
          href={contact.cv.href}
          target="_blank"
          rel="noopener"
          aria-label={contact.cv.ariaLabel}
        >
          <Clay name="cv" color="rose" />
          <span className="icon-l">Lebenslauf</span>
        </a>
      </li>
      <li>
        <a className="icon" href={contact.github.href}>
          <Clay name="github" color="ink" ink />
          <span className="icon-l">GitHub</span>
        </a>
      </li>
      <li>
        <a className="icon" href={contact.linkedin.href}>
          <Clay name="linkedin" color="blue" />
          <span className="icon-l">LinkedIn</span>
        </a>
      </li>
      <li>
        <a className="icon" href="https://fuelivo.de">
          <span className="ico ico-img">
            <Image
              src={fuelivoAppIcon}
              alt=""
              width={60}
              height={60}
              sizes="60px"
            />
          </span>
          <span className="icon-l">Fuelivo</span>
        </a>
      </li>
      <li>
        {/* Opens the blog as a window over the desktop (intercepted route). */}
        <Link className="icon" href="/blog" scroll={false}>
          <Clay name="blog" color={BLOG_COLOR} />
          <span className="icon-l">Blog</span>
        </Link>
      </li>
      <li>
        <AppLauncher app="browser" label={zeitLabel}>
          <Clay name="browser" color="lilac" />
          <span className="icon-l" aria-hidden="true">
            Zeitmaschine
          </span>
        </AppLauncher>
        {/* Without script the window cannot open (the launcher hides, base.css): the
            icon leads to the time machine's page instead. */}
        <noscript>
          <Link
            className="icon"
            href="/zeitmaschine"
            prefetch={false}
            aria-label={zeitLabel}
          >
            <Clay name="browser" color="lilac" />
            <span className="icon-l" aria-hidden="true">
              Zeitmaschine
            </span>
          </Link>
        </noscript>
      </li>
      <li className="icon-trash-li">
        <TrashLauncher />
      </li>
    </ul>
  );
}
