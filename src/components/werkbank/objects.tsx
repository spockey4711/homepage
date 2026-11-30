import type { ReactNode } from "react";

import type { StationObject } from "@/content/werkbank";

// The things on the workbench, drawn from above in clay. Each has one outline
// (.o-sil): an open station shows only that outline, dashed, like the painted
// shape of a tool on a shadow board. Details (.o-det) appear once it is there.

const OBJECTS: Record<StationObject, ReactNode> = {
  platine: (
    <>
      <rect
        className="o-sil"
        x="7"
        y="13"
        width="50"
        height="38"
        rx="4"
        fill="var(--o-pcb)"
      />
      <path
        className="o-det"
        d="M15 44h10l4-5h8M39 21h-7l-3 4h-8"
        fill="none"
        stroke="var(--o-trace)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g className="o-det" fill="var(--o-pad)">
        <circle cx="17" cy="22" r="3.2" />
        <circle cx="27" cy="31" r="3.2" />
        <circle cx="37" cy="31" r="3.2" />
        <circle cx="47" cy="22" r="3.2" />
        <circle cx="47" cy="40" r="3.2" />
        <circle cx="17" cy="33" r="3.2" />
      </g>
      <rect
        className="o-det"
        x="40"
        y="12"
        width="9"
        height="4"
        rx="1"
        fill="var(--o-metal)"
      />
    </>
  ),
  gehaeuse: (
    <>
      <rect
        className="o-sil"
        x="5"
        y="10"
        width="54"
        height="44"
        rx="10"
        fill="var(--o-case)"
      />
      <rect
        className="o-det"
        x="11"
        y="16"
        width="30"
        height="32"
        rx="5"
        fill="var(--o-case-in)"
      />
      <circle className="o-det" cx="50" cy="22" r="5" fill="var(--o-case-in)" />
      <circle className="o-det" cx="50" cy="40" r="4" fill="var(--o-case-in)" />
      <path
        className="o-det"
        d="M18 16v32M26 16v32M34 16v32M11 26h30M11 37h30"
        stroke="var(--o-case)"
        strokeWidth="1.4"
        opacity="0.55"
      />
    </>
  ),
  teile: (
    <>
      <rect
        className="o-sil"
        x="6"
        y="14"
        width="52"
        height="36"
        rx="6"
        fill="var(--o-tray)"
      />
      <g className="o-det" fill="var(--o-tray-in)">
        <rect x="10" y="18" width="20" height="13" rx="3" />
        <rect x="34" y="18" width="20" height="13" rx="3" />
        <rect x="10" y="34" width="44" height="12" rx="3" />
      </g>
      <g className="o-det">
        <rect
          x="13"
          y="21"
          width="6"
          height="6"
          rx="1.5"
          fill="var(--clay-coral)"
        />
        <rect
          x="21"
          y="21"
          width="6"
          height="6"
          rx="1.5"
          fill="var(--clay-coral)"
        />
        <circle cx="40" cy="24.5" r="2.6" fill="var(--o-metal)" />
        <circle cx="47" cy="24.5" r="2.6" fill="var(--o-metal)" />
        <rect
          x="14"
          y="37"
          width="7"
          height="6"
          rx="1.5"
          fill="var(--clay-yellow)"
        />
        <rect
          x="23"
          y="37"
          width="7"
          height="6"
          rx="1.5"
          fill="var(--clay-yellow)"
        />
        <rect
          x="32"
          y="37"
          width="7"
          height="6"
          rx="1.5"
          fill="var(--clay-yellow)"
        />
        <circle cx="47" cy="40" r="3.2" fill="var(--clay-blue)" />
      </g>
    </>
  ),
  lupe: (
    <>
      <path
        className="o-sil"
        d="M26 8a18 18 0 1 1 0 36a18 18 0 0 1 0-36ZM39 41l5-5l13 13a3.5 3.5 0 0 1-5 5Z"
        fill="var(--o-rim)"
      />
      <circle className="o-det" cx="26" cy="26" r="13" fill="var(--o-lens)" />
      <path
        className="o-det"
        d="M18 21a10 10 0 0 1 7-6"
        fill="none"
        stroke="var(--clay-hi)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path
        className="o-det"
        d="M45 42l4-4l8 8a2.8 2.8 0 0 1-4 4Z"
        fill="var(--clay-coral)"
      />
    </>
  ),
  paket: (
    <>
      <rect
        className="o-sil"
        x="9"
        y="9"
        width="46"
        height="46"
        rx="4"
        fill="var(--o-box)"
      />
      <path className="o-det" d="M28 9h8v46h-8z" fill="var(--o-tape)" />
      <path
        className="o-det"
        d="M9 28h46v8H9z"
        fill="var(--o-tape)"
        opacity="0.7"
      />
      <rect
        className="o-det"
        x="40"
        y="41"
        width="11"
        height="9"
        rx="1.5"
        fill="var(--clay-hi)"
        opacity="0.85"
      />
    </>
  ),
  spule: (
    <>
      <circle
        className="o-sil"
        cx="32"
        cy="32"
        r="25"
        fill="var(--clay-coral)"
      />
      <circle
        className="o-det"
        cx="32"
        cy="32"
        r="19"
        fill="none"
        stroke="var(--o-coil)"
        strokeWidth="1.2"
        strokeDasharray="1.5 2.5"
      />
      <circle className="o-det" cx="32" cy="32" r="11" fill="var(--o-hub)" />
      <circle className="o-det" cx="32" cy="32" r="4.5" fill="var(--o-hole)" />
      <path
        className="o-det"
        d="M54 40c4 3 4 9-1 12"
        fill="none"
        stroke="var(--clay-coral)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  loetkolben: (
    <>
      <path
        className="o-sil"
        d="M10 47.5l22-22a5 5 0 0 1 7 7l-22 22a5 5 0 0 1-7-7ZM36 25l13-13l3 3l-13 13Z"
        fill="var(--clay-blue)"
      />
      <path
        className="o-det"
        d="M36 25l13-13l3 3l-13 13Z"
        fill="var(--o-metal)"
      />
      <path className="o-det" d="M49 12l6-5l2 2l-5 6Z" fill="var(--o-tip)" />
      <path
        className="o-det"
        d="M15 46l14-14"
        stroke="var(--clay-hi)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle
        className="o-det"
        cx="47"
        cy="47"
        r="6"
        fill="none"
        stroke="var(--o-metal)"
        strokeWidth="2.4"
      />
      <circle className="o-det" cx="47" cy="47" r="2" fill="var(--o-metal)" />
    </>
  ),
  chip: (
    <>
      <rect
        className="o-sil"
        x="15"
        y="15"
        width="34"
        height="34"
        rx="4"
        fill="var(--o-case)"
      />
      <path
        className="o-det"
        d="M21 15V9M27 15V9M33 15V9M39 15V9M45 15V9M21 49v6M27 49v6M33 49v6M39 49v6M45 49v6M15 21H9M15 27H9M15 33H9M15 39H9M15 45H9M49 21h6M49 27h6M49 33h6M49 39h6M49 45h6"
        stroke="var(--o-metal)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle
        className="o-det"
        cx="22"
        cy="22"
        r="2.2"
        fill="var(--o-case-in)"
      />
      <rect
        className="o-det"
        x="24"
        y="29"
        width="16"
        height="6"
        rx="1.5"
        fill="var(--o-case-in)"
        opacity="0.7"
      />
    </>
  ),
};

/** One object of the bench as an inline SVG; purely decorative, the label names it. */
export function BenchObject({ object }: { object: StationObject }) {
  return (
    <svg
      className="wb-obj"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      {OBJECTS[object]}
    </svg>
  );
}
