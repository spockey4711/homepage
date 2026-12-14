"use client";

import { useEffect, useRef, useState } from "react";

import { osLabel, site } from "@/config/site";
import { roleFromSearch, roleHref, roles, type RoleId } from "@/content/rollen";
import { isPlaceholder } from "@/lib/content/placeholder";
import { clayStyle } from "@/lib/os/clay";

import { focusOrigin } from "./focus-origin";
import { Glyph } from "./icons";

/** Fallback for focus on close: the system menu button or the mobile pill. */
const RETURN_FOCUS = ".mb-logo, .pill";

function visible(el: Element | null): el is HTMLElement {
  return (
    el instanceof HTMLElement &&
    el !== document.body &&
    el.isConnected &&
    el.getClientRects().length > 0
  );
}

/**
 * "Benutzer wechseln": a login screen where the visitor picks a role instead of typing a
 * password (src/content/rollen.ts, docs/adr/0007). A native modal <dialog>: focus trap,
 * inert page and Escape come with it. Each role is a plain link to `/?als=<id>`, a
 * full page load like a fresh login, which also resets the window arrangement.
 */
export function UserSwitch({
  onClose,
  leaving,
}: {
  onClose(): void;
  leaving: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const currentRef = useRef<HTMLAnchorElement>(null);
  // Mounted only after a click, so reading the address here never differs from the server.
  const [search] = useState(() => window.location.search);
  const current: RoleId = roleFromSearch(search);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = focusOrigin();
    if (!dialog.open) dialog.showModal();
    currentRef.current?.focus();
    const frame = requestAnimationFrame(() => dialog.classList.add("is-shown"));
    return () => {
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
      const target = visible(opener)
        ? opener
        : Array.from(document.querySelectorAll(RETURN_FOCUS)).find(visible);
      target?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (leaving) ref.current?.classList.remove("is-shown");
  }, [leaving]);

  return (
    <dialog
      ref={ref}
      className="login"
      aria-labelledby="login-h"
      data-leaving={leaving ? "" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="login-in">
        <span
          className="login-blob"
          data-mono={site.monogram}
          aria-hidden="true"
        />
        <h2 className="login-h" id="login-h">
          Benutzer wechseln
        </h2>
        <p className="login-os">{osLabel}</p>
        <ul className="login-roles">
          {roles.map((r) => {
            const isCurrent = r.id === current;
            return (
              <li key={r.id}>
                <a
                  ref={isCurrent ? currentRef : undefined}
                  className="login-role"
                  href={roleHref(r.id, search)}
                  aria-current={isCurrent ? "page" : undefined}
                  data-role={r.id}
                >
                  <span
                    className="ico login-ava"
                    style={clayStyle(r.color)}
                    aria-hidden="true"
                  >
                    <Glyph name={r.glyph} />
                  </span>
                  <span className="login-name">{r.label}</span>
                  <span className="login-hint">{r.hint}</span>
                  <span
                    className={
                      isPlaceholder(r.description)
                        ? "login-desc ph"
                        : "login-desc"
                    }
                  >
                    {r.description}
                  </span>
                  {isCurrent ? (
                    <span className="login-now">angemeldet</span>
                  ) : null}
                </a>
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn btn-ghost btn-s" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </dialog>
  );
}
