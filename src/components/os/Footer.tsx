import Link from "next/link";
import { Fragment } from "react";

import { AppButton } from "@/components/desktop/AppLauncher";
import { TrashLauncher } from "@/components/desktop/DesktopIcons";
import { dockItems, legalLinks } from "@/config/navigation";
import { osLabel, site } from "@/config/site";

export function Footer() {
  return (
    <footer className="foot">
      {/* Mobile slot: the trash on the wallpaper at the end of the page. */}
      <TrashLauncher className="foot-trash only-mobile" />
      {/* Mobile only (CSS): the sections without the pill, e.g. without script. */}
      <nav className="foot-nav" aria-label="Bereiche">
        <ul>
          {dockItems.map(({ anchor, label }) => (
            <li key={anchor}>
              <Link href={`/#${anchor}`}>{label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <p>
        <AppButton app="system" className="foot-os">
          <span className="sr-only">Über dieses System: </span>
          {osLabel} <span className="foot-sep">·</span> {site.osTagline}
        </AppButton>{" "}
        <span className="foot-sep">·</span> {site.city}
      </p>
      <p>
        {legalLinks.map(({ label, href }, i) => (
          <Fragment key={href}>
            {i > 0 ? " " : null}
            <Link href={href}>{label}</Link>
          </Fragment>
        ))}
      </p>
    </footer>
  );
}
