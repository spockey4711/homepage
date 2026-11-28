/**
 * Drawn stand-in for the Hockey video analysis until Yannik picks a real frame:
 * a top-down pitch with tactic markings over a tag timeline and the audio track
 * with the double whistle. Fixed app colours, like a screenshot, so it reads the
 * same in every day phase.
 */

/** Goal moment: playhead, "Tor" tag and the double whistle line up here. */
const GOAL_X = 356;

const PLAYERS_A: readonly [number, number][] = [
  [212, 118],
  [258, 196],
  [318, 150],
  [372, 104],
  [402, 214],
  [452, 160],
];
const PLAYERS_B: readonly [number, number][] = [
  [292, 92],
  [346, 186],
  [428, 128],
  [478, 222],
  [508, 112],
  [546, 172],
];

const TAGS: readonly { x: number; label: string; tone: string }[] = [
  { x: 92, label: "Ecke", tone: "#6aa7ff" },
  { x: 214, label: "gut", tone: "#4fd1a5" },
  { x: GOAL_X, label: "Tor", tone: "#ffb454" },
  { x: 488, label: "blöd", tone: "#ff7a7a" },
];

/** Quiet crowd noise with small blips, two tall spikes for the double whistle. */
function waveform(): string {
  const base = 364;
  let d = `M28 ${base}`;
  for (let x = 28; x < 612; x += 6) {
    const whistle = x >= GOAL_X - 14 && x <= GOAL_X + 14;
    if (whistle) {
      const tall =
        Math.abs(x - (GOAL_X - 8)) < 3 || Math.abs(x - (GOAL_X + 4)) < 3;
      d += tall
        ? `L${x + 2} ${base - 22}L${x + 4} ${base + 14}`
        : `L${x + 3} ${base - 4}`;
    } else {
      const blip = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
      d +=
        blip > 0.8
          ? `L${x + 2} ${(base - 3 - blip * 5).toFixed(1)}L${x + 4} ${base + 3}`
          : "";
    }
    d += `L${x + 6} ${base}`;
  }
  return d;
}

export function HockeyShot() {
  return (
    <figure className="shot shot-dark shot-sketch">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="Skizze der Analyse-Ansicht: Spielfeld von oben mit markiertem Spielzug, darunter eine Zeitleiste mit Tags und der Tonspur, in der ein Doppelpfiff markiert ist."
      >
        <defs>
          <linearGradient id="hs-turf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a6fc0" />
            <stop offset="1" stopColor="#1d5499" />
          </linearGradient>
          <marker
            id="hs-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10z" fill="#ffb454" />
          </marker>
        </defs>

        {/* App chrome */}
        <rect width="640" height="400" fill="#0e141c" />
        <rect width="640" height="30" fill="#151d28" />
        <circle cx="18" cy="15" r="4" fill="#ff7a7a" />
        <circle cx="32" cy="15" r="4" fill="#ffb454" />
        <circle cx="46" cy="15" r="4" fill="#4fd1a5" />
        <text x="66" y="19" className="hs-ui">
          Skizze · Analyse · 2. Halbzeit
        </text>
        <rect x="548" y="7" width="78" height="16" rx="8" fill="#ffb454" />
        <text x="587" y="19" textAnchor="middle" className="hs-ui hs-chip">
          Slow-Mo 0,5x
        </text>

        {/* Pitch */}
        <rect
          x="16"
          y="38"
          width="608"
          height="244"
          rx="6"
          fill="url(#hs-turf)"
        />
        <g className="hs-turf-stripes">
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={16 + i * 76} y="38" width="38" height="244" />
          ))}
        </g>
        <g className="hs-lines">
          <rect x="40" y="56" width="560" height="208" rx="2" />
          <path d="M320 56v208M180 56v208M460 56v208" />
          <path d="M40 98a62 62 0 0 1 0 124M600 98a62 62 0 0 0 0 124" />
          <path d="M40 146h-8v28h8M600 146h8v28h-8" />
        </g>

        {/* Tactic markings */}
        <path
          className="hs-pass"
          d="M318 150C352 128 398 116 452 160"
          markerEnd="url(#hs-arrow)"
        />
        <path className="hs-run" d="M402 214C440 214 500 206 548 196" />
        <circle className="hs-ring" cx="318" cy="150" r="17" />
        <rect
          x="334"
          y="64"
          width="104"
          height="22"
          rx="6"
          fill="#0e141c"
          fillOpacity="0.78"
        />
        <text x="386" y="79" textAnchor="middle" className="hs-ui">
          Spielzug 3: Aufbau
        </text>

        {PLAYERS_B.map(([x, y]) => (
          <circle key={`b${x}`} cx={x} cy={y} r="7" className="hs-p-b" />
        ))}
        {PLAYERS_A.map(([x, y]) => (
          <circle key={`a${x}`} cx={x} cy={y} r="7" className="hs-p-a" />
        ))}
        <circle cx="326" cy="144" r="3" fill="#fff6c2" />

        {/* Timeline with tags */}
        <rect x="16" y="294" width="608" height="94" rx="6" fill="#151d28" />
        <rect x="28" y="326" width="584" height="4" rx="2" fill="#263241" />
        <rect
          x="28"
          y="326"
          width={GOAL_X - 28}
          height="4"
          rx="2"
          fill="#4c5d72"
        />
        {TAGS.map((t) => (
          <g key={t.label}>
            <rect
              x={t.x - 22}
              y="302"
              width="44"
              height="17"
              rx="8.5"
              fill={t.tone}
              fillOpacity="0.2"
              stroke={t.tone}
            />
            <text
              x={t.x}
              y="314.5"
              textAnchor="middle"
              className="hs-ui"
              fill={t.tone}
            >
              {t.label}
            </text>
            <path d={`M${t.x} 320v12`} stroke={t.tone} strokeWidth="2" />
          </g>
        ))}

        {/* Audio track, double whistle at the goal */}
        <path className="hs-wave" d={waveform()} />
        <rect
          x="338"
          y="338"
          width="44"
          height="44"
          rx="5"
          className="hs-hit"
        />
        <text x={GOAL_X + 26} y="381" className="hs-ui" fill="#ffb454">
          Doppelpfiff
        </text>
        <path d={`M${GOAL_X} 322v62`} stroke="#ffffff" strokeWidth="1.5" />
        <circle cx={GOAL_X} cy="328" r="3.5" fill="#ffffff" />
      </svg>
    </figure>
  );
}
