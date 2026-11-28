"use client";

import { demos, type DemoId } from "@/content/demos";

import { FloatingWindow } from "./FloatingWindow";

/**
 * A static demo from public/demos/ in an ywOS window. The iframe only exists while the
 * window is open, so the demo loads on demand.
 */
export function DemoWindow({
  id,
  onClose,
  leaving = false,
}: {
  id: DemoId;
  onClose(): void;
  leaving?: boolean;
}) {
  const demo = demos[id];
  return (
    <FloatingWindow
      id={id}
      group={null}
      title={demo.title}
      width={1060}
      className="fwin-demo"
      bodyClassName="demo"
      onClose={onClose}
      closeLabel={`${demo.title} schließen`}
      modal
      leaving={leaving}
    >
      <div className="demo-view">
        <iframe src={demo.href} title={demo.title} />
      </div>
      <a className="demo-out" href={demo.href} target="_blank" rel="noopener">
        Im eigenen Tab öffnen
      </a>
    </FloatingWindow>
  );
}
