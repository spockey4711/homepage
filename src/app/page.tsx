import { Desktops } from "@/components/desktop/Desktops";
import { DEFAULT_ROLE } from "@/content/rollen";

export default function Home() {
  return <Desktops roleId={DEFAULT_ROLE} />;
}
