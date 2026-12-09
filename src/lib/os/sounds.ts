// System sounds: off by default, switched on in "Bedienungshilfen" for this visit, like
// the display settings there (docs/adr/0008): nothing is stored, a reload starts quiet.
// The files load only once the visitor turns sound on. Generated with Higgsfield Seed
// Audio, levelled and cut with ffmpeg; public/sounds/.

export const SOUNDS = ["start", "fenster", "papierkorb", "katze"] as const;
export type SoundId = (typeof SOUNDS)[number];

let enabled = false;
const players = new Map<SoundId, HTMLAudioElement>();
const listeners = new Set<() => void>();

function player(id: SoundId): HTMLAudioElement {
  let audio = players.get(id);
  if (!audio) {
    audio = new Audio(`/sounds/${id}.mp3`);
    audio.preload = "auto";
    players.set(id, audio);
  }
  return audio;
}

export function soundsOn(): boolean {
  return enabled;
}

/** Turns sound on or off; turning it on loads the files and answers with the chime. */
export function setSounds(on: boolean): void {
  enabled = on;
  if (on) {
    for (const id of SOUNDS) player(id);
    playSound("start");
  } else {
    for (const audio of players.values()) audio.pause();
  }
  for (const l of listeners) l();
}

/** Plays a sound from the start, if sound is on. A blocked or failed play stays silent. */
export function playSound(id: SoundId): void {
  if (!enabled) return;
  const audio = player(id);
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

/** Test helper: off, and no files loaded. */
export function forgetSounds(): void {
  enabled = false;
  players.clear();
}

/** For useSyncExternalStore. */
export function subscribeSounds(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
