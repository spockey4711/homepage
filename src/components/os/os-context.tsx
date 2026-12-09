"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { ZEIT_IDS, type ZeitId } from "@/content/zeitmaschine";
import { reducedMotion } from "@/lib/a11y/settings";
import { playSound } from "@/lib/os/sounds";
import {
  initialWmState,
  isDockCycle,
  nextDockTarget,
  wmReducer,
  type DockGroup,
  type WindowSpec,
  type WmState,
} from "@/lib/os/windows";
import {
  cologneClock,
  type Phase,
  type SunTimes,
} from "@/lib/time/cologne-clock";
import {
  resolvePhase,
  resolveSunMinute,
  type PhaseMode,
} from "@/lib/time/phase-mode";
import { applyThemeColor, PHASE_THEME_COLOR } from "@/lib/time/theme-color";
import { useShellCapabilities } from "@/shells/active-shell";

import { trackFocusOrigin } from "./focus-origin";
import { currentLayer, isLayerLeft, pushLayer } from "./use-history-layer";

/* ------------------------------------------------------------------ window manager */

export interface WmApi {
  state: WmState;
  register(spec: WindowSpec, el: HTMLElement | null): void;
  unregister(id: string): void;
  front(id: string): void;
  move(id: string, dx: number, dy: number): void;
  shade(id: string, open?: boolean): void;
  reset(): void;
  /**
   * Applies a dock click and returns the element of the window it raised, whether
   * the click cycled on to another window of the group, and whether that window was
   * in front already (a repeated click on a group with one window).
   */
  dock(group: DockGroup): {
    element: HTMLElement | null;
    cycled: boolean;
    again: boolean;
  };
  element(id: string): HTMLElement | null;
  /** Latest state without subscribing, for event handlers. */
  stateRef: RefObject<WmState>;
}

const WmContext = createContext<WmApi | null>(null);

/* ------------------------------------------------------------------ time of day */

export interface OsTime {
  /** null until mounted: the server does not know the visitor's clock. */
  minute: number | null;
  realMinute: number | null;
  phase: Phase | null;
  sun: SunTimes | null;
  dayLabel: string;
  /** Scrubbed minute (or the one from `?zeit=`), null for the real time. */
  override: number | null;
  /**
   * Scrubs to a minute (which hands a forced phase back to "Köln"), or with null returns
   * to the real time and lets go of `?zeit=`.
   */
  setOverride(min: number | null): void;
  /** The time of day switch, see src/lib/time/phase-mode.ts. */
  mode: PhaseMode;
  setMode(mode: PhaseMode): void;
  /** `?zeit=` still applies: it beats the switch, which is locked until "Echte Zeit". */
  zeitLocked: boolean;
}

const TimeContext = createContext<OsTime | null>(null);

/* ------------------------------------------------------------------ cat, apps, space */

export type AppId =
  | "trash"
  | "browser"
  | "system"
  | "bericht"
  | "zimmer"
  | "tageszeit"
  | "benutzer"
  | "werkbank"
  | "bedienung";

export interface OsShell {
  catOn: string;
  /** Moves the cat to another window; `from` is where it jumped off, for the animation. */
  moveCat(to: string, from: DOMRect | null): void;
  catFromRef: RefObject<DOMRect | null>;
  openApps: readonly AppId[];
  /** Apps playing their closing animation (mobile sheets), still in `openApps`. */
  leavingApps: readonly AppId[];
  /**
   * Opens an app. With history layers (mobile) it adds a history entry, so Back closes
   * it; `replace` takes over the current entry instead (an app opened from Wohin).
   */
  openApp(
    id: AppId,
    opener?: HTMLElement | null,
    options?: { replace?: boolean },
  ): void;
  /**
   * Closes an app, with history layers by going back. `release` closes it without
   * touching history, for when the caller replaces its entry (a link out of the app).
   */
  closeApp(id: AppId, options?: { release?: boolean }): void;
  /** Version shown in the time machine (the "browser" app). */
  zeit: ZeitId;
  setZeit(id: ZeitId): void;
  spaceLabel: string;
  setSpaceLabel(label: string): void;
  currentGroup: DockGroup | null;
  setCurrentGroup(group: DockGroup | null): void;
}

const ShellContext = createContext<OsShell | null>(null);

/** Closing animation of a mobile sheet (docs/MOBIL-FEINPLANUNG.md, section 8). */
const SHEET_CLOSE_MS = 240;

function readZeit(): number | null {
  if (typeof window === "undefined") return null;
  return cologneClock.parseZeit(window.location.search);
}

export function OsProvider({ children }: { children: ReactNode }) {
  /* window manager */
  const [state, dispatch] = useReducer(wmReducer, initialWmState);
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const elements = useRef(new Map<string, HTMLElement>());

  const register = useCallback((spec: WindowSpec, el: HTMLElement | null) => {
    if (el) elements.current.set(spec.id, el);
    dispatch({ type: "register", spec });
  }, []);
  const unregister = useCallback((id: string) => {
    elements.current.delete(id);
    dispatch({ type: "unregister", id });
  }, []);
  const front = useCallback(
    (id: string) => dispatch({ type: "front", id }),
    [],
  );
  const move = useCallback(
    (id: string, dx: number, dy: number) =>
      dispatch({ type: "move", id, dx, dy }),
    [],
  );
  const shade = useCallback(
    (id: string, open?: boolean) => dispatch({ type: "shade", id, open }),
    [],
  );
  const reset = useCallback(() => dispatch({ type: "reset" }), []);
  const element = useCallback(
    (id: string) => elements.current.get(id) ?? null,
    [],
  );
  const dock = useCallback((group: DockGroup) => {
    const id = nextDockTarget(stateRef.current, group);
    const cycled = isDockCycle(stateRef.current, group);
    const again = id !== null && stateRef.current.frontId === id;
    dispatch({ type: "dock", group });
    return {
      element: id ? (elements.current.get(id) ?? null) : null,
      cycled,
      again,
    };
  }, []);

  const wm = useMemo<WmApi>(
    () => ({
      state,
      register,
      unregister,
      front,
      move,
      shade,
      reset,
      dock,
      element,
      stateRef,
    }),
    [state, register, unregister, front, move, shade, reset, dock, element],
  );

  /* time of day */
  const [override, setOverrideState] = useState<number | null>(null);
  const [zeitLocked, setZeitLocked] = useState(false);
  // Only in this state, never stored: a reload starts with "Köln" again.
  const [mode, setMode] = useState<PhaseMode>("koeln");
  const [now, setNow] = useState<Date | null>(null);
  const zeitLockedRef = useRef(false);
  const setOverride = useCallback((min: number | null) => {
    setOverrideState(min);
    if (min === null) {
      zeitLockedRef.current = false;
      setZeitLocked(false);
    } else if (!zeitLockedRef.current) {
      setMode("koeln");
    }
  }, []);
  useEffect(() => {
    // Client-only values (URL, clock) are read after hydration on purpose.
    /* eslint-disable react-hooks/set-state-in-effect */
    const zeit = readZeit();
    zeitLockedRef.current = zeit !== null;
    setZeitLocked(zeit !== null);
    setOverrideState(zeit);
    setNow(new Date());
    /* eslint-enable react-hooks/set-state-in-effect */
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const time = useMemo<OsTime>(() => {
    if (!now) {
      return {
        minute: null,
        realMinute: null,
        phase: null,
        sun: null,
        dayLabel: "",
        override,
        setOverride,
        mode,
        setMode,
        zeitLocked,
      };
    }
    const day = cologneClock.cologneDay(now);
    const sun = cologneClock.sunTimes(day);
    const minute = override ?? day.min;
    return {
      minute,
      realMinute: day.min,
      phase: resolvePhase({
        mode,
        zeit: zeitLocked ? override : null,
        minute,
        sun,
      }),
      sun,
      dayLabel: day.label,
      override,
      setOverride,
      mode,
      setMode,
      zeitLocked,
    };
  }, [now, override, setOverride, mode, zeitLocked]);

  useEffect(() => {
    if (time.phase && document.documentElement.dataset.phase !== time.phase) {
      document.documentElement.dataset.phase = time.phase;
    }
    if (time.phase) applyThemeColor(PHASE_THEME_COLOR, time.phase);
  }, [time.phase]);

  // Kölner Schatten: the sun position behind the window shadows. applySun writes only
  // whole degrees that changed, so the real clock touches the styles every few minutes.
  useEffect(() => {
    if (!now) return;
    const day = cologneClock.cologneDay(now);
    const min = resolveSunMinute({
      mode,
      zeit: zeitLocked ? override : null,
      minute: override ?? day.min,
      sun: cologneClock.sunTimes(day),
    });
    cologneClock.applySun(cologneClock.sunPosition(day, min));
  }, [now, override, mode, zeitLocked]);

  /* shell */
  // Windows and dialogs return focus to where it came from (focus-origin.ts).
  useEffect(() => trackFocusOrigin(), []);
  const [catOn, setCatOn] = useState("welcome");
  const catFromRef = useRef<DOMRect | null>(null);
  const moveCat = useCallback((to: string, from: DOMRect | null) => {
    catFromRef.current = from;
    setCatOn(to);
  }, []);

  const { historyLayers } = useShellCapabilities();
  const [openApps, setOpenApps] = useState<readonly AppId[]>([]);
  const [leavingApps, setLeavingApps] = useState<readonly AppId[]>([]);
  /** History layer of each open app (mobile), see useHistoryLayer. */
  const appLayers = useRef(new Map<AppId, string>());
  const leaveTimers = useRef(new Map<AppId, number>());

  const openApp = useCallback(
    (
      id: AppId,
      _opener?: HTMLElement | null,
      options?: { replace?: boolean },
    ) => {
      if (historyLayers && !appLayers.current.has(id)) {
        appLayers.current.set(id, pushLayer(options?.replace));
      }
      const timer = leaveTimers.current.get(id);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        leaveTimers.current.delete(id);
        setLeavingApps((apps) => apps.filter((a) => a !== id));
      }
      if (!openApps.includes(id)) {
        playSound(id === "trash" ? "papierkorb" : "fenster");
      }
      setOpenApps((apps) => (apps.includes(id) ? apps : [...apps, id]));
      // Already open: bring it forward instead of opening a second one.
      if (stateRef.current.windows[id]) front(id);
    },
    [front, historyLayers, openApps],
  );

  /** Removes the app; a mobile sheet first plays its closing animation. */
  const dropApp = useCallback(
    (id: AppId) => {
      appLayers.current.delete(id);
      const gone = () => {
        leaveTimers.current.delete(id);
        setLeavingApps((apps) => apps.filter((a) => a !== id));
        setOpenApps((apps) => apps.filter((a) => a !== id));
      };
      if (!historyLayers || reducedMotion()) {
        gone();
        return;
      }
      if (leaveTimers.current.has(id)) return;
      setLeavingApps((apps) => (apps.includes(id) ? apps : [...apps, id]));
      leaveTimers.current.set(id, window.setTimeout(gone, SHEET_CLOSE_MS));
    },
    [historyLayers],
  );

  const closeApp = useCallback(
    (id: AppId, options?: { release?: boolean }) => {
      const layer = appLayers.current.get(id);
      // popstate then drops it.
      if (!options?.release && layer && currentLayer() === layer) {
        window.history.back();
        return;
      }
      dropApp(id);
    },
    [dropApp],
  );

  // Back (button, gesture, keyboard) left an app's entry: close that app.
  useEffect(() => {
    function onPopState() {
      for (const [id, layer] of appLayers.current) {
        if (isLayerLeft(layer)) dropApp(id);
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dropApp]);

  const [zeit, setZeit] = useState<ZeitId>(ZEIT_IDS[0]);
  const [spaceLabel, setSpaceLabel] = useState("Home");
  const [currentGroup, setCurrentGroup] = useState<DockGroup | null>(null);

  const shell = useMemo<OsShell>(
    () => ({
      catOn,
      moveCat,
      catFromRef,
      openApps,
      leavingApps,
      openApp,
      closeApp,
      zeit,
      setZeit,
      spaceLabel,
      setSpaceLabel,
      currentGroup,
      setCurrentGroup,
    }),
    [
      catOn,
      moveCat,
      openApps,
      leavingApps,
      openApp,
      closeApp,
      zeit,
      spaceLabel,
      currentGroup,
    ],
  );

  return (
    <WmContext.Provider value={wm}>
      <TimeContext.Provider value={time}>
        <ShellContext.Provider value={shell}>{children}</ShellContext.Provider>
      </TimeContext.Provider>
    </WmContext.Provider>
  );
}

function need<T>(value: T | null, name: string): T {
  if (value === null)
    throw new Error(`${name} must be used inside <OsProvider>`);
  return value;
}

export const useWm = () => need(useContext(WmContext), "useWm");
export const useOsTime = () => need(useContext(TimeContext), "useOsTime");
export const useShell = () => need(useContext(ShellContext), "useShell");
