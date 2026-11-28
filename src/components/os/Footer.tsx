import Link from "next/link";
import { Fragment } from "react";

import { dockItems, legalLinks } from "@/config/navigation";
import { osLabel, site } from "@/config/site";

export function Footer() {
  return (
    <footer className="foot">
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
        {osLabel} <span className="foot-sep">·</span> {site.osTagline}{" "}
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
