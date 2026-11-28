import Link from "next/link";

import { osLabel, site } from "@/config/site";

export function Footer() {
  return (
    <footer className="foot">
      <p>
        {osLabel} <span className="foot-sep">·</span> {site.osTagline}{" "}
        <span className="foot-sep">·</span> {site.city}
      </p>
      <p>
        <Link href="/impressum">Impressum</Link>{" "}
        <Link href="/datenschutz">Datenschutz</Link>
      </p>
    </footer>
  );
}
