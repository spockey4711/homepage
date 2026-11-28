import Link from "next/link";
import { Fragment } from "react";

import { legalLinks } from "@/config/navigation";
import { osLabel, site } from "@/config/site";

export function Footer() {
  return (
    <footer className="foot">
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
