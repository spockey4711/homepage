"use client";

import { useId, useSyncExternalStore } from "react";

import {
  COLOR_FILTERS,
  readSettings,
  resetSettings,
  setFilter,
  setToggle,
  settingsSnapshot,
  subscribeSettings,
  isCustomised,
  type A11yToggle,
  type ColorFilter,
} from "@/lib/a11y/settings";
import { setSounds, soundsOn, subscribeSounds } from "@/lib/os/sounds";

import { FloatingWindow } from "./FloatingWindow";

const TOGGLES: { key: A11yToggle; label: string }[] = [
  { key: "motion", label: "Bewegung reduzieren" },
  { key: "transparency", label: "Transparenz reduzieren" },
  { key: "contrast", label: "Kontrast erhöhen" },
  { key: "text", label: "Größere Schrift" },
];

const FILTER_LABEL: Record<ColorFilter, { name: string; hint?: string }> = {
  none: { name: "Aus" },
  protanopia: { name: "Protanopie", hint: "Rotschwäche" },
  deuteranopia: { name: "Deuteranopie", hint: "Grünschwäche" },
  tritanopia: { name: "Tritanopie", hint: "Blauschwäche" },
  grayscale: { name: "Graustufen" },
};

/**
 * "Bedienungshilfen": display settings for this visit (docs/adr/0008). Every change
 * applies at once through the attributes on <html> (src/lib/a11y/settings.ts); the
 * window can stay open while the visitor looks at the result.
 */
export function Bedienungshilfen({
  onClose,
  leaving,
}: {
  onClose(): void;
  leaving: boolean;
}) {
  // The snapshot string only drives re-rendering; the values come from the DOM.
  useSyncExternalStore(subscribeSettings, settingsSnapshot, () => "");
  const root = document.documentElement;
  const settings = readSettings(root);
  const customised = isCustomised(root);
  const sound = useSyncExternalStore(subscribeSounds, soundsOn, () => false);
  const viewId = useId();
  const soundId = useId();
  const filterId = useId();
  const filterName = useId();

  return (
    <FloatingWindow
      id="bedienung"
      group={null}
      title="Bedienungshilfen"
      meta="für diesen Besuch"
      width={400}
      className="fwin-a11y"
      bodyClassName="a11y"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
    >
      <h3 className="a11y-group" id={viewId}>
        Anzeige
      </h3>
      <ul className="a11y-list" aria-labelledby={viewId}>
        {TOGGLES.map(({ key, label }) => (
          <li key={key}>
            <label className="a11y-row">
              <span>{label}</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                data-setting={key}
                checked={settings[key]}
                onChange={(e) => setToggle(key, e.currentTarget.checked)}
              />
            </label>
          </li>
        ))}
      </ul>

      <h3 className="a11y-group" id={soundId}>
        Ton
      </h3>
      <ul className="a11y-list" aria-labelledby={soundId}>
        <li>
          <label className="a11y-row">
            <span>Systemklänge</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              data-setting="sound"
              checked={sound}
              onChange={(e) => setSounds(e.currentTarget.checked)}
            />
          </label>
        </li>
      </ul>

      <fieldset className="a11y-filters" aria-labelledby={filterId}>
        <legend className="a11y-group" id={filterId}>
          Farbfilter
        </legend>
        <ul className="a11y-list">
          {COLOR_FILTERS.map((f) => (
            <li key={f}>
              <label className="a11y-row a11y-radio">
                <span>
                  {FILTER_LABEL[f].name}
                  {FILTER_LABEL[f].hint ? (
                    <span className="a11y-hint">{FILTER_LABEL[f].hint}</span>
                  ) : null}
                </span>
                <input
                  type="radio"
                  name={filterName}
                  value={f}
                  checked={settings.filter === f}
                  onChange={() => setFilter(f)}
                />
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="a11y-foot">
        <button
          type="button"
          className="btn btn-ghost btn-s"
          disabled={!customised}
          onClick={resetSettings}
        >
          Zurücksetzen
        </button>
      </div>
    </FloatingWindow>
  );
}
