import { dockItems } from "@/config/navigation";
import { zeitVersions } from "@/content/zeitmaschine";
import { publicPages } from "@/lib/seo/pages";

import { normalize, slugify, type Destination } from "./correct";

/**
 * Everything the 404 page can correct a typo to, built on the server from the real
 * routes: every public page (projects, time machine, demos, blog and its posts, legal
 * pages, src/lib/seo/pages.ts), the static pages of the time machine (/2001) and the
 * sections of the home page ("/kontakt" means "/#kontakt"). Pages come first, so on a
 * tie the cat rather suggests a page than a section.
 */
export function buildDestinations(): Destination[] {
  const pages: Destination[] = publicPages().map(({ path, label }) => {
    const slug = normalize(path).split("/").at(-1) ?? "";
    return { href: path, label, keys: slug ? [slug] : [] };
  });

  const statics: Destination[] = zeitVersions.flatMap((v) =>
    v.page ? [{ href: v.page, label: v.title, keys: [], reload: true }] : [],
  );

  // The parent folder of the case studies ("/projekte") is the work section.
  const projectFolder = pages
    .find((p) => p.href.startsWith("/projekte/"))
    ?.href.split("/")[1];
  const sections: Destination[] = dockItems
    .filter((d) => d.anchor !== "start")
    .map((d) => ({
      href: `/#${d.anchor}`,
      label: d.label,
      keys: [
        d.anchor,
        slugify(d.label),
        ...(d.anchor === "arbeit" && projectFolder ? [projectFolder] : []),
      ],
    }));

  return [...pages, ...statics, ...sections];
}
