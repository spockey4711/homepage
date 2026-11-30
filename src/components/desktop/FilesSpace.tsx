import { Window } from "@/components/os/Window";
import { finderEntries } from "@/content/projects";
import { orderBy, type Role } from "@/content/rollen";

import { Finder } from "./Finder";

export function FilesSpace({ role }: { role: Role }) {
  const entries = orderBy(finderEntries, (e) => e.name, role.finderFirst);
  return (
    <section
      className="space space-files"
      id="dateien"
      data-space="Dateien"
      data-group="dateien"
      aria-labelledby="dateien-h"
    >
      <h2 className="space-h" id="dateien-h">
        Alles andere{" "}
        <span className="space-n">{finderEntries.length} Projekte</span>
      </h2>
      <Window
        id="finder"
        group="dateien"
        initialZ={2}
        title="~/ProgrammierProjekte"
        titleAs="p"
        ariaLabel="Projektordner"
        className="win-finder"
        bodyClassName="finder-body"
      >
        <Finder entries={entries} />
      </Window>
    </section>
  );
}
