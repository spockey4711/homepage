import { AboutSpace } from "@/components/desktop/AboutSpace";
import { AnchorLinks } from "@/components/desktop/AnchorLinks";
import { FilesSpace } from "@/components/desktop/FilesSpace";
import { Squish } from "@/components/desktop/Squish";
import { StartSpace } from "@/components/desktop/StartSpace";
import { WorkSpace } from "@/components/desktop/WorkSpace";
import { ScrollSpy } from "@/components/os/ScrollSpy";
import { getTrainingSummary } from "@/lib/training";

export default async function Home() {
  const training = await getTrainingSummary();
  return (
    <main id="main">
      <StartSpace training={training} />
      <WorkSpace />
      <FilesSpace />
      <AboutSpace training={training} />
      <ScrollSpy />
      <AnchorLinks />
      <Squish />
    </main>
  );
}
