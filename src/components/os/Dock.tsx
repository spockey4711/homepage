"use client";

import Link from "next/link";
import type { CSSProperties } from "react";

import { dockItems } from "@/config/navigation";
import { windowCount } from "@/lib/os/windows";

import { Glyph } from "./icons";
import { useShell, useWm } from "./os-context";
import { useDockActivate } from "./use-dock";

function squish(el: Element | null) {
  if (!el) return;
  el.classList.remove("squish");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("squish");
}

/** The dock: main navigation, always above every window. */
export function Dock() {
  const { state } = useWm();
  const { currentGroup } = useShell();
  const activate = useDockActivate();

  return (
    <nav className="dock glass" aria-label="Hauptnavigation">
      <ul>
        {dockItems.map((item) => {
          const count = windowCount(state, item.group);
          return (
            <li key={item.group}>
              <Link
                className="d-app"
                href={`/#${item.anchor}`}
                data-group={item.group}
                aria-current={currentGroup === item.group ? "true" : undefined}
                // One name: the badge is a positioned box, and a text inside it would
                // be joined to the label with a space ("Home , 2 Fenster").
                aria-label={
                  count > 1 ? `${item.label}, ${count} Fenster` : undefined
                }
                onClick={(e) => {
                  squish(e.currentTarget.querySelector(".ico"));
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  if (activate(item.group, item.anchor, e.detail === 0))
                    e.preventDefault();
                }}
              >
                <span
                  className="ico ico-s"
                  style={
                    { "--c": `var(--clay-${item.color})` } as CSSProperties
                  }
                >
                  <Glyph name={item.group} />
                </span>
                <span className="d-l">{item.label}</span>
                {count > 1 ? (
                  <span
                    className="d-count"
                    data-testid={`dock-count-${item.group}`}
                  >
                    <span aria-hidden="true">{count}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
