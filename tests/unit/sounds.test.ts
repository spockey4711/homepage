import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  playSound,
  forgetSounds,
  setSounds,
  soundsOn,
  SOUNDS,
  subscribeSounds,
} from "@/lib/os/sounds";

/** A stand-in for HTMLAudioElement that records what the module asks of it. */
class FakeAudio {
  static made: FakeAudio[] = [];
  currentTime = 0;
  preload = "";
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  constructor(public src: string) {
    FakeAudio.made.push(this);
  }
}

function made(name: string): FakeAudio | undefined {
  return FakeAudio.made.find((a) => a.src === `/sounds/${name}.mp3`);
}

describe("system sounds", () => {
  beforeEach(() => {
    FakeAudio.made = [];
    forgetSounds();
    vi.stubGlobal("Audio", FakeAudio);
  });
  afterEach(() => {
    setSounds(false);
    vi.unstubAllGlobals();
  });

  it("are off by default and load nothing", () => {
    expect(soundsOn()).toBe(false);
    playSound("fenster");
    expect(FakeAudio.made).toHaveLength(0);
  });

  it("load every file when turned on and answer with the chime", () => {
    setSounds(true);
    expect(FakeAudio.made.map((a) => a.src).sort()).toEqual(
      SOUNDS.map((s) => `/sounds/${s}.mp3`).sort(),
    );
    expect(made("start")!.play).toHaveBeenCalledOnce();
  });

  it("play from the start while on and stop when turned off", () => {
    setSounds(true);
    const fenster = made("fenster")!;
    fenster.currentTime = 0.2;
    playSound("fenster");
    expect(fenster.currentTime).toBe(0);
    expect(fenster.play).toHaveBeenCalledOnce();
    setSounds(false);
    expect(fenster.pause).toHaveBeenCalled();
    playSound("fenster");
    expect(fenster.play).toHaveBeenCalledOnce();
  });

  it("tell subscribers about the switch", () => {
    const listener = vi.fn();
    const stop = subscribeSounds(listener);
    setSounds(true);
    expect(listener).toHaveBeenCalledOnce();
    stop();
    setSounds(false);
    expect(listener).toHaveBeenCalledOnce();
  });
});
