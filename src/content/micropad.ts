// The micro-pad's keymap, as configured in its firmware: Vial-QMK, file
// micro-pad/firmware/micropad/keymaps/vial/keymap.c (layers, keys, encoder map). Every
// code below is copied from there; the descriptions of the HOST keys come from the
// layer table in micro-pad/PLAN.md (section 6). HOST hands the key to the Mac daemon
// micropadd, every other code is a plain key code that works without it.
// The pad is not built yet; the window says what each key will do on the Mac.

/** Physical controls, named like the layout in the firmware's keyboard.json. */
export const CONTROL_IDS = [
  "jUp",
  "jLeft",
  "jPush",
  "jRight",
  "jDown",
  "a1",
  "a2",
  "a3",
  "dial",
  "b1",
  "b2",
  "b3",
  "b4",
  "c1",
  "c2",
  "c3",
  "c4",
  "touch",
  "lyr",
  "go",
  "d4",
] as const;
export type ControlId = (typeof CONTROL_IDS)[number];

/** The encoder's turn directions (encoder_map in keymap.c). */
export type EncoderDir = "ccw" | "cw";
export type Input = ControlId | EncoderDir;

/** Short names as printed in keyboard.json / PLAN.md. */
export const CONTROL_NAME: Record<ControlId, string> = {
  jUp: "Joystick oben",
  jLeft: "Joystick links",
  jPush: "Joystick drücken",
  jRight: "Joystick rechts",
  jDown: "Joystick unten",
  a1: "A1",
  a2: "A2",
  a3: "A3",
  dial: "Drehregler drücken",
  b1: "B1",
  b2: "B2",
  b3: "B3",
  b4: "B4",
  c1: "C1",
  c2: "C2",
  c3: "C3",
  c4: "C4",
  touch: "Touch",
  lyr: "Layer",
  go: "GO",
  d4: "D4",
};

export interface CalloutLine {
  /** The inputs this line describes; their codes are shown as the shortcut. */
  on: readonly Input[];
  /** E.g. "Drehen", "Druck", "Halten". */
  prefix?: string;
  /** What it does on the Mac, plain German. */
  text: string;
}

export interface Callout {
  id: string;
  /** Control name in the callout ("B1", "Joystick"). */
  title: string;
  /** Keys the callout points at. */
  targets: readonly ControlId[];
  lines: readonly CalloutLine[];
}

export interface PadLayer {
  id: string;
  name: string;
  /** Underglow colour of the layer, `layer_colors` in micropad.c. */
  rgb: readonly [number, number, number];
  /** Key codes exactly as in keymap.c; "_______" falls through to layer 0. */
  keymap: Readonly<Record<ControlId, string>>;
  encoder: Readonly<Record<EncoderDir, string>>;
  callouts: readonly Callout[];
}

const ____ = "_______";
const OPEN = "Host-Aktion, noch nicht festgelegt";

const J = ["jUp", "jLeft", "jRight", "jDown"] as const;

/** Joystick, rows as in LAYOUT(): up, left, push, right, down. */
function joystick(
  up: string,
  left: string,
  push: string,
  right: string,
  down: string,
) {
  return { jUp: up, jLeft: left, jPush: push, jRight: right, jDown: down };
}

export const layers: readonly PadLayer[] = [
  {
    id: "agents",
    name: "Agents",
    rgb: [0, 90, 255],
    keymap: {
      ...joystick("HOST", "HOST", "HOST", "HOST", "HOST"),
      a1: "HOST",
      a2: "HOST",
      a3: "HOST",
      dial: "HOST",
      b1: "HOST",
      b2: "HOST",
      b3: "HOST",
      b4: "HOST",
      c1: "HOST",
      c2: "HOST",
      c3: "HOST",
      c4: "HOST",
      touch: "KC_F18",
      lyr: "LYR",
      go: "HOST",
      d4: "KC_ESC",
    },
    encoder: { ccw: "HOST", cw: "HOST" },
    callouts: [
      {
        id: "joystick",
        title: "Joystick",
        targets: ["jPush"],
        lines: [
          { on: J, prefix: "Richtungen", text: "Pane-Fokus in herdr" },
          {
            on: ["jPush"],
            prefix: "Druck",
            text: "Letzte Benachrichtigung",
          },
        ],
      },
      {
        id: "agent",
        title: "A1 A2 A3",
        targets: ["a1", "a2", "a3"],
        lines: [
          {
            on: ["a1", "a2", "a3"],
            text: "Agent in herdr fokussieren, Ghostty nach vorn",
          },
          {
            on: ["a1", "a2", "a3"],
            prefix: "Halten",
            text: "Enter an den Agenten (Freigabe)",
          },
        ],
      },
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          {
            on: ["ccw", "cw"],
            prefix: "Drehen",
            text: "Agenten durchschalten",
          },
          { on: ["dial"], prefix: "Druck", text: OPEN },
        ],
      },
      {
        id: "b1",
        title: "B1",
        targets: ["b1"],
        lines: [{ on: ["b1"], text: "Neuer Agent-Pane" }],
      },
      {
        id: "b2",
        title: "B2",
        targets: ["b2"],
        lines: [{ on: ["b2"], text: "Nächster Agent" }],
      },
      {
        id: "b3",
        title: "B3",
        targets: ["b3"],
        lines: [{ on: ["b3"], text: "Voriger Agent" }],
      },
      {
        id: "b4",
        title: "B4",
        targets: ["b4"],
        lines: [{ on: ["b4"], text: "herdr goto" }],
      },
      {
        id: "c1",
        title: "C1",
        targets: ["c1"],
        lines: [{ on: ["c1"], text: "lazygit als Popup" }],
      },
      {
        id: "c2",
        title: "C2",
        targets: ["c2"],
        lines: [{ on: ["c2"], text: "yazi als Popup" }],
      },
      {
        id: "c3",
        title: "C3",
        targets: ["c3"],
        lines: [{ on: ["c3"], text: "btop als Popup" }],
      },
      {
        id: "c4",
        title: "C4",
        targets: ["c4"],
        lines: [{ on: ["c4"], text: "Pane zoomen" }],
      },
      {
        id: "touch",
        title: "Touch",
        targets: ["touch"],
        lines: [{ on: ["touch"], text: "Push-to-talk für Wispr Flow" }],
      },
      {
        id: "lyr",
        title: "Layer",
        targets: ["lyr"],
        lines: [
          { on: ["lyr"], prefix: "Tippen", text: "Nächster Layer" },
          { on: ["lyr"], prefix: "Halten", text: "Zurück zu Agents" },
        ],
      },
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "Enter an den fokussierten Agenten" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: "Escape" }],
      },
    ],
  },
  {
    id: "media",
    name: "Media",
    rgb: [0, 200, 60],
    keymap: {
      ...joystick("KC_VOLU", "KC_MPRV", "KC_MPLY", "KC_MNXT", "KC_VOLD"),
      a1: ____,
      a2: ____,
      a3: ____,
      dial: "KC_MUTE",
      b1: "KC_MPLY",
      b2: "KC_MPRV",
      b3: "KC_MNXT",
      b4: "HOST",
      c1: "HOST",
      c2: "HOST",
      c3: "HOST",
      c4: "HOST",
      touch: ____,
      lyr: ____,
      go: "KC_MPLY",
      d4: "HOST",
    },
    encoder: { ccw: "KC_VOLD", cw: "KC_VOLU" },
    callouts: [
      {
        id: "joystick",
        title: "Joystick",
        targets: ["jPush"],
        lines: [
          { on: ["jUp", "jDown"], prefix: "Oben, unten", text: "Lauter, leiser" },
          {
            on: ["jLeft", "jRight"],
            prefix: "Links, rechts",
            text: "Voriger, nächster Titel",
          },
          { on: ["jPush"], prefix: "Druck", text: "Play/Pause" },
        ],
      },
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          { on: ["ccw", "cw"], prefix: "Drehen", text: "Systemlautstärke" },
          { on: ["dial"], prefix: "Druck", text: "Ton aus" },
        ],
      },
      {
        id: "b1",
        title: "B1",
        targets: ["b1"],
        lines: [{ on: ["b1"], text: "Play/Pause" }],
      },
      {
        id: "b2",
        title: "B2",
        targets: ["b2"],
        lines: [{ on: ["b2"], text: "Voriger Titel" }],
      },
      {
        id: "b3",
        title: "B3",
        targets: ["b3"],
        lines: [{ on: ["b3"], text: "Nächster Titel" }],
      },
      {
        id: "b4",
        title: "B4",
        targets: ["b4"],
        lines: [{ on: ["b4"], text: "Spotify nach vorn" }],
      },
      {
        id: "c1",
        title: "C1",
        targets: ["c1"],
        lines: [{ on: ["c1"], text: "Spotify: Zufallswiedergabe" }],
      },
      {
        id: "c2",
        title: "C2",
        targets: ["c2"],
        lines: [{ on: ["c2"], text: "Spotify: Titel liken" }],
      },
      {
        id: "c3",
        title: "C3",
        targets: ["c3"],
        lines: [{ on: ["c3"], text: "Ausgabegerät wechseln" }],
      },
      {
        id: "c4",
        title: "C4",
        targets: ["c4"],
        lines: [{ on: ["c4"], text: "Spotify-Lautstärke" }],
      },
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "Play/Pause" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: OPEN }],
      },
    ],
  },
  {
    id: "dev",
    name: "Dev",
    rgb: [140, 0, 255],
    keymap: {
      ...joystick("HOST", "HOST", "HOST", "HOST", "HOST"),
      a1: ____,
      a2: ____,
      a3: ____,
      dial: "HOST",
      b1: "HOST",
      b2: "HOST",
      b3: "HOST",
      b4: "HOST",
      c1: "HOST",
      c2: "HOST",
      c3: "HOST",
      c4: "HOST",
      touch: ____,
      lyr: ____,
      go: "HOST",
      d4: "HOST",
    },
    encoder: { ccw: "MS_WHLU", cw: "MS_WHLD" },
    callouts: [
      {
        id: "joystick",
        title: "Joystick",
        targets: ["jPush"],
        lines: [{ on: [...J, "jPush"], text: OPEN }],
      },
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          {
            on: ["ccw", "cw"],
            prefix: "Drehen",
            text: "Scrollen",
          },
          { on: ["dial"], prefix: "Druck", text: OPEN },
        ],
      },
      {
        id: "b1",
        title: "B1",
        targets: ["b1"],
        lines: [{ on: ["b1"], text: "Pull Requests (gh pr list) als Popup" }],
      },
      {
        id: "b2",
        title: "B2",
        targets: ["b2"],
        lines: [{ on: ["b2"], text: "Repo im Browser (gh browse)" }],
      },
      {
        id: "b3",
        title: "B3",
        targets: ["b3"],
        lines: [{ on: ["b3"], text: "CI-Lauf verfolgen (gh run watch)" }],
      },
      {
        id: "b4",
        title: "B4",
        targets: ["b4"],
        lines: [{ on: ["b4"], text: "Projekt in Zed öffnen" }],
      },
      {
        id: "c1",
        title: "C1",
        targets: ["c1"],
        lines: [{ on: ["c1"], text: "lazygit" }],
      },
      {
        id: "c2",
        title: "C2",
        targets: ["c2"],
        lines: [{ on: ["c2"], text: "Claude Desktop" }],
      },
      {
        id: "c3",
        title: "C3",
        targets: ["c3"],
        lines: [{ on: ["c3"], text: "Neuer pi-Agent" }],
      },
      {
        id: "c4",
        title: "C4",
        targets: ["c4"],
        lines: [{ on: ["c4"], text: "Worktree" }],
      },
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "Pull Request des Branches öffnen" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: "CI-Status" }],
      },
    ],
  },
  {
    id: "server",
    name: "Server",
    rgb: [255, 110, 0],
    keymap: {
      ...joystick("HOST", "HOST", "HOST", "HOST", "HOST"),
      a1: ____,
      a2: ____,
      a3: ____,
      dial: "HOST",
      b1: "HOST",
      b2: "HOST",
      b3: "HOST",
      b4: "HOST",
      c1: "HOST",
      c2: "HOST",
      c3: "HOST",
      c4: "HOST",
      touch: ____,
      lyr: ____,
      go: "HOST",
      d4: "HOST",
    },
    encoder: { ccw: "MS_WHLU", cw: "MS_WHLD" },
    callouts: [
      {
        id: "joystick",
        title: "Joystick",
        targets: ["jPush"],
        lines: [{ on: [...J, "jPush"], text: OPEN }],
      },
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          {
            on: ["ccw", "cw"],
            prefix: "Drehen",
            text: "Scrollen",
          },
          { on: ["dial"], prefix: "Druck", text: OPEN },
        ],
      },
      {
        id: "b1",
        title: "B1",
        targets: ["b1"],
        lines: [{ on: ["b1"], text: "herdr auf dem Server (herdr --remote)" }],
      },
      {
        id: "b2",
        title: "B2",
        targets: ["b2"],
        lines: [{ on: ["b2"], text: "Tailscale" }],
      },
      {
        id: "b3",
        title: "B3",
        targets: ["b3"],
        lines: [{ on: ["b3"], text: "Docker" }],
      },
      {
        id: "b4",
        title: "B4",
        targets: ["b4"],
        lines: [{ on: ["b4"], text: "Supabase" }],
      },
      {
        id: "scripts",
        title: "C1 bis C4",
        targets: ["c1", "c2", "c3", "c4"],
        lines: [
          {
            on: ["c1", "c2", "c3", "c4"],
            text: "Eigene Server-Skripte, noch leer",
          },
        ],
      },
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "SSH-Pane" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: OPEN }],
      },
    ],
  },
  {
    id: "fenster",
    name: "Fenster",
    rgb: [200, 200, 200],
    keymap: {
      ...joystick("A(KC_K)", "A(KC_H)", "A(KC_TAB)", "A(KC_L)", "A(KC_J)"),
      a1: ____,
      a2: ____,
      a3: ____,
      dial: ____,
      b1: "A(KC_1)",
      b2: "A(KC_2)",
      b3: "A(KC_3)",
      b4: "A(KC_4)",
      c1: "A(KC_5)",
      c2: "A(KC_8)",
      c3: "A(KC_9)",
      c4: "A(KC_F)",
      touch: ____,
      lyr: ____,
      go: "S(G(KC_4))",
      d4: "C(A(G(KC_O)))",
    },
    encoder: { ccw: "KC_BRID", cw: "KC_BRIU" },
    callouts: [
      {
        id: "joystick",
        title: "Joystick",
        targets: ["jPush"],
        lines: [
          {
            on: ["jLeft", "jDown", "jUp", "jRight"],
            prefix: "Richtungen",
            text: "AeroSpace: Fenster-Fokus links, unten, oben, rechts",
          },
          {
            on: ["jPush"],
            prefix: "Druck",
            text: "AeroSpace: zum letzten Workspace",
          },
        ],
      },
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          { on: ["ccw", "cw"], prefix: "Drehen", text: "Bildschirmhelligkeit" },
        ],
      },
      ...(["b1", "b2", "b3", "b4", "c1", "c2", "c3", "c4"] as const).map(
        (k, i) => ({
          id: k,
          title: CONTROL_NAME[k],
          targets: [k],
          lines: [
            {
              on: [k],
              text: `AeroSpace: Workspace ${["1", "2", "3", "4", "5", "8", "9", "F"][i]}`,
            },
          ],
        }),
      ),
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "Shottr: Bildschirmausschnitt" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: "Shottr: Text erkennen (OCR)" }],
      },
    ],
  },
  {
    id: "meeting",
    name: "Meeting",
    rgb: [255, 0, 30],
    keymap: {
      ...joystick("KC_NO", "KC_NO", "KC_NO", "KC_NO", "KC_NO"),
      a1: ____,
      a2: ____,
      a3: ____,
      dial: "KC_MUTE",
      b1: "HOST",
      b2: "HOST",
      b3: "HOST",
      b4: "HOST",
      c1: "KC_NO",
      c2: "KC_NO",
      c3: "KC_NO",
      c4: "KC_NO",
      touch: ____,
      lyr: ____,
      go: "HOST",
      d4: "HOST",
    },
    encoder: { ccw: "KC_VOLD", cw: "KC_VOLU" },
    callouts: [
      {
        id: "dial",
        title: "Drehregler",
        targets: ["dial"],
        lines: [
          { on: ["ccw", "cw"], prefix: "Drehen", text: "Lautstärke" },
          { on: ["dial"], prefix: "Druck", text: "Ton aus" },
        ],
      },
      {
        id: "b1",
        title: "B1",
        targets: ["b1"],
        lines: [{ on: ["b1"], text: "Mikrofon stumm" }],
      },
      {
        id: "b2",
        title: "B2",
        targets: ["b2"],
        lines: [{ on: ["b2"], text: "Kamera an oder aus" }],
      },
      {
        id: "b3",
        title: "B3",
        targets: ["b3"],
        lines: [{ on: ["b3"], text: "Hand heben" }],
      },
      {
        id: "b4",
        title: "B4",
        targets: ["b4"],
        lines: [{ on: ["b4"], text: "Bildschirm teilen" }],
      },
      {
        id: "go",
        title: "GO",
        targets: ["go"],
        lines: [{ on: ["go"], text: "Mikrofon stumm" }],
      },
      {
        id: "d4",
        title: "D4",
        targets: ["d4"],
        lines: [{ on: ["d4"], text: "Auflegen" }],
      },
    ],
  },
];

/** Yannik's words about the pad; a placeholder until he writes them. */
export const belegungNote =
  "[1-2 Sätze zur Belegung und dazu, dass das Pad noch nicht gebaut ist, Yannik]";
