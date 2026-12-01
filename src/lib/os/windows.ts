// Window manager state for the OS: stacking order, drag offsets, shading and the
// dock behaviour. Pure functions only, the React side lives in components/os.

export const DOCK_GROUPS = [
  "start",
  "arbeit",
  "dateien",
  "ueber",
  "kontakt",
] as const;
export type DockGroup = (typeof DOCK_GROUPS)[number];

export interface WindowSpec {
  id: string;
  /** Dock icon this window belongs to; null for windows without one (trash, browser). */
  group: DockGroup | null;
  /** Position inside its dock group, used for cycling. */
  order: number;
  /** Stacking value before anyone touched the window. */
  initialZ: number;
}

export interface WindowEntry extends WindowSpec {
  z: number;
  dx: number;
  dy: number;
  shaded: boolean;
}

export interface WmState {
  windows: Record<string, WindowEntry>;
  /** Highest z handed out so far. */
  zTop: number;
  frontId: string | null;
  /** The window the last dock click brought forward, to know when to cycle. */
  lastDock: { group: DockGroup; id: string } | null;
}

export const Z_BASE = 10;

export const initialWmState: WmState = {
  windows: {},
  zTop: Z_BASE,
  frontId: null,
  lastDock: null,
};

export type WmAction =
  | { type: "register"; spec: WindowSpec }
  | { type: "unregister"; id: string }
  | { type: "front"; id: string }
  | { type: "move"; id: string; dx: number; dy: number }
  | { type: "shade"; id: string; open?: boolean }
  | { type: "dock"; group: DockGroup }
  | { type: "reset" };

/** Windows of a dock group in their cycling order. */
export function groupMembers(state: WmState, group: DockGroup): WindowEntry[] {
  return Object.values(state.windows)
    .filter((w) => w.group === group)
    .sort((a, b) => a.order - b.order);
}

export function windowCount(state: WmState, group: DockGroup): number {
  return groupMembers(state, group).length;
}

/**
 * Which window a click on a dock icon brings forward. Like macOS: the first click
 * raises the most recently active window of that group; further clicks (while that
 * window is still in front) cycle through the group's windows in order.
 */
export function nextDockTarget(
  state: WmState,
  group: DockGroup,
): string | null {
  const members = groupMembers(state, group);
  if (members.length === 0) return null;
  const i = cycleIndex(state, group, members);
  if (i !== -1) return members[(i + 1) % members.length]!.id;
  let best = members[0]!;
  for (const w of members) if (w.z > best.z) best = w;
  return best.id;
}

/** Position of the dock's last pick in the group while it is still in front, else -1. */
function cycleIndex(
  state: WmState,
  group: DockGroup,
  members: WindowEntry[],
): number {
  const last = state.lastDock;
  if (!last || last.group !== group || state.frontId !== last.id) return -1;
  return members.findIndex((w) => w.id === last.id);
}

/**
 * Whether a click on this dock icon moves on to another window of the group (a
 * further click while the dock's last pick is in front), not to the group as such.
 */
export function isDockCycle(state: WmState, group: DockGroup): boolean {
  const members = groupMembers(state, group);
  return members.length > 1 && cycleIndex(state, group, members) !== -1;
}

/**
 * Whether "Fenster anordnen" has anything to put back: a window moved away from its
 * place or folded. Like macOS, the entry is greyed out otherwise.
 */
export function canArrange(state: WmState): boolean {
  return Object.values(state.windows).some(
    (w) => w.dx !== 0 || w.dy !== 0 || w.shaded,
  );
}

function raise(state: WmState, id: string): WmState {
  const win = state.windows[id];
  if (!win) return state;
  if (state.frontId === id && win.z === state.zTop) return state;
  const zTop = state.zTop + 1;
  return {
    ...state,
    zTop,
    frontId: id,
    windows: { ...state.windows, [id]: { ...win, z: zTop } },
  };
}

function patch(
  state: WmState,
  id: string,
  change: Partial<WindowEntry>,
): WmState {
  const win = state.windows[id];
  if (!win) return state;
  return {
    ...state,
    windows: { ...state.windows, [id]: { ...win, ...change } },
  };
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case "register": {
      const { spec } = action;
      const existing = state.windows[spec.id];
      const entry: WindowEntry = existing
        ? { ...existing, ...spec }
        : { ...spec, z: spec.initialZ, dx: 0, dy: 0, shaded: false };
      return { ...state, windows: { ...state.windows, [spec.id]: entry } };
    }
    case "unregister": {
      if (!state.windows[action.id]) return state;
      const windows = { ...state.windows };
      delete windows[action.id];
      return {
        ...state,
        windows,
        frontId: state.frontId === action.id ? null : state.frontId,
        lastDock: state.lastDock?.id === action.id ? null : state.lastDock,
      };
    }
    case "front": {
      const next = raise(state, action.id);
      // A window raised by hand breaks the dock cycle, unless it is the dock's own pick.
      if (next.lastDock && next.lastDock.id !== action.id)
        return { ...next, lastDock: null };
      return next;
    }
    case "move":
      return patch(state, action.id, { dx: action.dx, dy: action.dy });
    case "shade": {
      const win = state.windows[action.id];
      if (!win) return state;
      const open = action.open ?? win.shaded;
      return patch(state, action.id, { shaded: !open });
    }
    case "dock": {
      const id = nextDockTarget(state, action.group);
      if (!id) return { ...state, lastDock: null };
      let next = raise(state, id);
      if (next.windows[id]?.shaded) next = patch(next, id, { shaded: false });
      return { ...next, lastDock: { group: action.group, id } };
    }
    case "reset": {
      const windows: Record<string, WindowEntry> = {};
      for (const [id, w] of Object.entries(state.windows)) {
        windows[id] = { ...w, z: w.initialZ, dx: 0, dy: 0, shaded: false };
      }
      return { windows, zTop: Z_BASE, frontId: null, lastDock: null };
    }
  }
}

/** Keeps a dragged window reachable: at most 60 % may leave the viewport sideways, never above the menu bar. */
export function clampOffset(input: {
  dx: number;
  dy: number;
  /** Untranslated left/top of the window in viewport coordinates. */
  baseLeft: number;
  baseTop: number;
  width: number;
  viewportWidth: number;
  menuBarHeight: number;
}): { dx: number; dy: number } {
  const minX = -input.baseLeft - input.width * 0.6;
  const maxX = input.viewportWidth - input.baseLeft - input.width * 0.4;
  const minY = input.menuBarHeight + 6 - input.baseTop;
  return {
    dx: Math.max(minX, Math.min(maxX, input.dx)),
    dy: Math.max(minY, input.dy),
  };
}
