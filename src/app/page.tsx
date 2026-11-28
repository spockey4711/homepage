import { AboutSpace } from "@/components/desktop/AboutSpace";
import { AnchorLinks } from "@/components/desktop/AnchorLinks";
import { FilesSpace } from "@/components/desktop/FilesSpace";
import { Squish } from "@/components/desktop/Squish";
import { StartSpace } from "@/components/desktop/StartSpace";
import { WorkSpace } from "@/components/desktop/WorkSpace";
import { ScrollSpy } from "@/components/os/ScrollSpy";

export default function Home() {
  return (
    <main id="main">
      <StartSpace />
      <WorkSpace />
      <FilesSpace />
      <AboutSpace />
      <ScrollSpy />
      <AnchorLinks />
      <Squish />
    </main>
  );
}
