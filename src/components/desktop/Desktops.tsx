import type { ReactNode } from "react";

import { AboutSpace } from "@/components/desktop/AboutSpace";
import { AnchorLinks } from "@/components/desktop/AnchorLinks";
import { FilesSpace } from "@/components/desktop/FilesSpace";
import { Squish } from "@/components/desktop/Squish";
import { StartSpace } from "@/components/desktop/StartSpace";
import { WorkSpace } from "@/components/desktop/WorkSpace";
import { ScrollSpy } from "@/components/os/ScrollSpy";
import { getRole, type RoleId, type SpaceId } from "@/content/rollen";

/**
 * The home page's desktops, arranged for a role (src/content/rollen.ts). Every role is
 * its own prerendered page, so the order is real DOM order: nothing is reordered on the
 * client, and reading and focus order match the screen (docs/adr/0007).
 */
export function Desktops({ roleId }: { roleId: RoleId }) {
  const role = getRole(roleId);
  const spaces: Record<SpaceId, ReactNode> = {
    arbeit: <WorkSpace key="arbeit" role={role} />,
    dateien: <FilesSpace key="dateien" role={role} />,
    ueber: <AboutSpace key="ueber" />,
  };
  return (
    <main id="main" data-als={role.id}>
      <StartSpace />
      {role.spaces.map((id) => spaces[id])}
      <ScrollSpy />
      <AnchorLinks />
      <Squish />
    </main>
  );
}
