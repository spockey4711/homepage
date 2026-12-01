/**
 * Drawn stand-in for the IW case study, which can show no real data: several input
 * files run through one pipeline, most cases come out done, a small rest goes to
 * manual review. Abstract bars instead of rows, so nothing reads as a data example.
 * Fixed app colours, like a screenshot, so it reads the same in every day phase.
 */

const AUTO = "#4fd1a5";
const MANUAL = "#ffb454";

const FILES = ["Datei A", "Datei B", "Datei C"] as const;
const FILE_Y = [46, 146, 246] as const;
const FILE_H = 88;

/** Bar widths of fake table rows, fixed so the sketch never changes between renders. */
const ROW_WIDTHS = [0.92, 0.7, 0.84, 0.58, 0.76] as const;

function Rows({
  x,
  y,
  width,
  count,
  tone,
}: {
  x: number;
  y: number;
  width: number;
  count: number;
  tone: string;
}) {
  return (
    <g fill={tone}>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={x}
          y={y + i * 11}
          width={width * ROW_WIDTHS[i % ROW_WIDTHS.length]!}
          height="5"
          rx="2.5"
        />
      ))}
    </g>
  );
}

const STEPS = ["einlesen", "aufbereiten", "abgleichen", "einteilen"] as const;

export function IwShot() {
  return (
    <figure className="shot shot-dark shot-sketch">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="Skizze des Ablaufs: drei große Eingabedateien laufen durch ein Python-Programm, das sie einliest, aufbereitet, abgleicht und einteilt. Der größte Teil ist danach automatisch erledigt, ein kleiner Rest geht in die manuelle Prüfung."
      >
        <defs>
          <marker
            id="iw-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10z" fill="#7f93ab" />
          </marker>
        </defs>

        {/* App chrome */}
        <rect width="640" height="400" fill="#0e141c" />
        <rect width="640" height="30" fill="#151d28" />
        <circle cx="18" cy="15" r="4" fill="#ff7a7a" />
        <circle cx="32" cy="15" r="4" fill="#ffb454" />
        <circle cx="46" cy="15" r="4" fill="#4fd1a5" />
        <text x="66" y="19" className="hs-ui">
          Skizze · Abgleich · Python
        </text>

        {/* Input files */}
        {FILES.map((name, i) => {
          const y = FILE_Y[i]!;
          return (
            <g key={name}>
              <rect
                x="16"
                y={y}
                width="176"
                height={FILE_H}
                rx="6"
                fill="#151d28"
              />
              <text x="28" y={y + 20} className="hs-ui">
                {name}
              </text>
              <Rows x={28} y={y + 32} width={152} count={5} tone="#3a4a5e" />
              <path
                d={`M192 ${y + FILE_H / 2}C224 ${y + FILE_H / 2} 228 200 252 200`}
                fill="none"
                stroke="#7f93ab"
                strokeWidth="1.5"
                markerEnd="url(#iw-arrow)"
              />
            </g>
          );
        })}

        {/* Pipeline */}
        <rect x="258" y="112" width="132" height="176" rx="8" fill="#151d28" />
        <text x="324" y="136" textAnchor="middle" className="hs-ui">
          Python
        </text>
        {STEPS.map((step, i) => (
          <g key={step}>
            <rect
              x="272"
              y={150 + i * 32}
              width="104"
              height="24"
              rx="6"
              fill="#263241"
            />
            <text
              x="324"
              y={166 + i * 32}
              textAnchor="middle"
              className="hs-ui"
            >
              {step}
            </text>
          </g>
        ))}
        <path
          d="M390 170C414 170 412 104 436 104"
          fill="none"
          stroke={AUTO}
          strokeWidth="2"
          markerEnd="url(#iw-arrow)"
        />
        <path
          d="M390 250C414 250 412 298 436 298"
          fill="none"
          stroke={MANUAL}
          strokeWidth="2"
          markerEnd="url(#iw-arrow)"
        />

        {/* Outcome: most cases done, a small rest for a person */}
        <rect
          x="442"
          y="46"
          width="182"
          height="206"
          rx="6"
          fill={AUTO}
          fillOpacity="0.1"
          stroke={AUTO}
        />
        <text x="454" y="66" className="hs-ui" fill={AUTO}>
          automatisch erledigt
        </text>
        <Rows x={454} y={80} width={158} count={15} tone={AUTO} />
        <rect
          x="442"
          y="270"
          width="182"
          height="64"
          rx="6"
          fill={MANUAL}
          fillOpacity="0.1"
          stroke={MANUAL}
          strokeDasharray="3 3"
        />
        <text x="454" y="290" className="hs-ui" fill={MANUAL}>
          manuelle Prüfung
        </text>
        <Rows x={454} y={302} width={158} count={2} tone={MANUAL} />

        {/* Share bar */}
        <rect x="16" y="350" width="608" height="38" rx="6" fill="#151d28" />
        <rect x="28" y="374" width="584" height="6" rx="3" fill={AUTO} />
        <rect x="560" y="374" width="52" height="6" rx="3" fill={MANUAL} />
        <text x="28" y="366" className="hs-ui">
          Anteil der Fälle
        </text>
        <text x="612" y="366" textAnchor="end" className="hs-ui" fill={MANUAL}>
          meist unter 10 % von Hand
        </text>
      </svg>
    </figure>
  );
}
