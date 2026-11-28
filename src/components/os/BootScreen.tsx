import { site } from "@/config/site";

/**
 * The mobile loading screen in login style. Always server-rendered and hidden by default;
 * the <head> script (src/lib/boot) decides whether it shows. Purely decorative: hidden
 * from assistive technology, no heading, no link.
 */
export function BootScreen() {
  return (
    <div className="boot-screen" aria-hidden="true">
      <div className="boot-in">
        <span className="boot-blob">{site.monogram.toUpperCase()}</span>
        <p className="boot-name">{site.owner}</p>
        <p className="boot-sub">{site.kernelName} lädt</p>
        <span className="boot-track">
          <i />
        </span>
      </div>
    </div>
  );
}
