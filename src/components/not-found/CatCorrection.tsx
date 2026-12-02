"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from "react";

import { reducedMotion } from "@/lib/a11y/settings";
import {
  align,
  displayPath,
  suggest,
  typos,
  type Destination,
} from "@/lib/not-found/correct";

// The 404's stylesheet comes with this chunk (LazyCatCorrection), not with every page.
import "@/styles/not-found.css";

/** What the cat is doing; also on the button as data-mood (E2E). */
type Mood = "asleep" | "awake" | "swipe" | "yawn";

/** The timeline of one round, in ms after it starts. */
const WAKE_MS = 900;
const SWIPE_MS = 1400;
const MATCH_SLEEP_MS = 3600;
const YAWN_MS = 1500;
const NO_MATCH_SLEEP_MS = 2300;
/** The letters start flying with the paw and land after this long. */
const LAND_MS = 760;

/** The correction's font size before it is fitted to the stage, in rem. */
const WORD_REM = 2;
/** Never smaller than this when fitting a long address, in px. */
const WORD_MIN_PX = 18;

const noop = () => () => {};

/**
 * The 404 page's zero is a curled-up cat. She wakes up, says "miau" and pushes the
 * mistyped address into the page it most likely meant; Enter goes there. With nothing
 * close enough she yawns and sleeps on, and the page offers the desktop.
 */
export function CatCorrection({
  destinations,
}: {
  destinations: readonly Destination[];
}) {
  // Restarts on every client navigation to another missing page.
  const pathname = usePathname();
  return <Correction key={pathname} destinations={destinations} />;
}

function Correction({
  destinations,
}: {
  destinations: readonly Destination[];
}) {
  // The server renders the page once for every missing path: only the browser knows it.
  const raw = useSyncExternalStore(
    noop,
    () => window.location.pathname,
    () => null,
  );
  const typed = raw === null ? null : displayPath(raw);
  const best = raw === null ? null : suggest(raw, destinations)?.destination;

  const wordRef = useRef<HTMLDivElement>(null);
  const yesRef = useRef<HTMLAnchorElement>(null);
  const timers = useRef<number[]>([]);
  const [mood, setMood] = useState<Mood>("asleep");
  const [talking, setTalking] = useState(false);
  const [say, setSay] = useState<"miau" | "hm?">("miau");
  const [shown, setShown] = useState(false);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const run = useCallback(() => {
    const word = wordRef.current;
    if (!word || typed === null) return;
    timers.current.splice(0).forEach(clearTimeout);
    setMood("asleep");
    setTalking(false);
    const calm = reducedMotion();
    const reveal = () => setShown(true);
    const from = typed;
    const letters = spell(word, from);
    fit(word);

    if (!best) {
      letters.forEach((s) => s.classList.add("bad"));
      if (calm) return reveal();
      later(WAKE_MS, () => {
        setMood("awake");
        setSay("hm?");
        setTalking(true);
      });
      later(YAWN_MS, () => {
        setMood("yawn");
        setTalking(false);
      });
      later(NO_MATCH_SLEEP_MS, () => {
        setMood("asleep");
        reveal();
      });
      return;
    }

    const to = best.href;
    const { map, keep, used } = align(from, to);
    letters.forEach((s, i) => {
      if (!keep[i]) s.classList.add("bad");
    });
    const moved = new Set(map.filter((j, i) => j >= 0 && !keep[i]));
    if (calm) {
      morph(word, from, to, letters, map, used, moved, false);
      return reveal();
    }
    later(WAKE_MS, () => {
      setMood("awake");
      setSay("miau");
      setTalking(true);
    });
    later(SWIPE_MS, () => {
      setMood("swipe");
      morph(word, from, to, letters, map, used, moved, true);
      later(LAND_MS, reveal);
    });
    later(MATCH_SLEEP_MS, () => {
      setMood("asleep");
      setTalking(false);
    });
  }, [typed, best, later]);

  // Wakes the cat once the fonts are there, so the letters are measured in their face.
  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (live) run();
    });
    const pending = timers.current;
    return () => {
      live = false;
      pending.splice(0).forEach(clearTimeout);
    };
  }, [run]);

  useEffect(() => {
    const word = wordRef.current;
    if (!word) return;
    const onResize = () => fit(word);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Enter anywhere on the page takes the suggestion, unless a control has the key.
  useEffect(() => {
    if (!shown || !best) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Enter" || e.defaultPrevented) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as Element | null;
      if (
        target?.closest(
          "a, button, input, textarea, select, [contenteditable], [role=dialog]",
        )
      ) {
        return;
      }
      e.preventDefault();
      yesRef.current?.click();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, best]);

  const label = best?.label;
  const n = best && typed !== null ? typos(typed, best.href) : 0;
  const what = n === 1 ? "einen Dreher" : `${n} Tipper`;
  const path = <code className="nf-path">{typed}</code>;

  return (
    <>
      <div className="nf-num">
        <span className="sr-only">404</span>
        <span aria-hidden="true">4</span>
        <span
          className={[
            "nf-cat",
            mood !== "asleep" && "is-awake",
            mood === "swipe" && "is-swiping",
            mood === "yawn" && "is-yawning",
            talking && "is-talking",
          ]
            .filter(Boolean)
            .join(" ")}
          data-mood={mood}
          data-testid="nf-cat"
        >
          <svg viewBox="0 0 180 250" aria-hidden="true">
            <g className="nf-breathe">
              <ellipse className="nf-body" cx="92" cy="142" rx="62" ry="86" />
              <path
                className="nf-tail"
                d="M150 196 C 168 236, 92 258, 52 236 C 36 228, 30 214, 40 204"
              />
              <g className="nf-head">
                <path
                  className="nf-fill"
                  d="M44 70 c-6 -10 -8 -26 -4 -42 l16 14 h26 l16 -14 c4 16 2 32 -4 42 c-8 12 -42 12 -50 0z"
                />
                <path
                  className="nf-eye shut"
                  d="M52 52 q5 5 10 0 M78 52 q5 5 10 0"
                />
                <path className="nf-eye open" d="M57 52h.01 M83 52h.01" />
                <ellipse className="nf-mouth" cx="70" cy="64" rx="7" ry="8" />
              </g>
              <ellipse
                className="nf-fill nf-paw"
                cx="70"
                cy="226"
                rx="13"
                ry="8"
              />
              <ellipse
                className="nf-fill nf-paw nf-paw-r"
                cx="98"
                cy="229"
                rx="13"
                ry="8"
              />
            </g>
          </svg>
          {/* Over the drawing, not around it: without script the button steps aside
              (docs/adr/0010) and the zero stays. */}
          <button
            type="button"
            className="nf-cat-btn"
            aria-label="Die Null, eine Katze. Antippen weckt sie und sie korrigiert die Adresse nochmal."
            onClick={run}
          />
          {/* Beside the button, so its name is only its label. */}
          <span className="nf-z" aria-hidden="true">
            <i>z</i>
            <i>z</i>
            <i>z</i>
          </span>
          <span className="cat-say nf-say" aria-hidden="true">
            {say}
          </span>
        </span>
        <span aria-hidden="true">4</span>
      </div>

      <div className="nf-stage" aria-hidden="true">
        <div className="nf-word" ref={wordRef} />
      </div>

      {/* The page's heading until the cat has read the address (and without
          JavaScript): her answer below brings its own h1 and replaces it. */}
      {!shown && (
        <h1 className="sr-only">Unter dieser Adresse liegt nichts.</h1>
      )}
      {typed === null && (
        <noscript>
          <p className="btn-row nf-meta">
            <Link className="btn btn-clay" href="/">
              Zum Desktop
            </Link>
          </p>
        </noscript>
      )}
      <div
        className={shown ? "nf-meta" : "nf-meta is-waiting"}
        aria-live="polite"
        data-testid="nf-meta"
      >
        {typed === null ? null : best ? (
          <>
            <h1>
              Die Katze meint: <span className="nf-nowrap">{label}</span>.
            </h1>
            <p>
              Unter {path} liegt nichts. Sie hat {what} gefunden und mit der
              Pfote zurechtgeschoben.
            </p>
            <div className="btn-row">
              <Go
                href={best.href}
                reload={best.reload}
                linkRef={yesRef}
                className="btn btn-clay"
              >
                Ja, zu {label}{" "}
                <kbd className="nf-kbd" aria-hidden="true">
                  Enter
                </kbd>
              </Go>
              <Link className="btn btn-ghost" href="/">
                Nein, zum Desktop
              </Link>
            </div>
            <button type="button" className="nf-replay" onClick={run}>
              Nochmal aufwecken
            </button>
          </>
        ) : (
          <>
            <h1>Nicht mal die Katze weiß, was das heißen soll.</h1>
            <p>
              Unter {path} liegt nichts, und nichts sieht so ähnlich aus. Sie
              schläft jetzt weiter, du nimmst am besten den Desktop.
            </p>
            <div className="btn-row">
              <Link className="btn btn-clay" href="/">
                Zum Desktop
              </Link>
              <Link className="btn btn-ghost" href="/#kontakt">
                Mir schreiben
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** A page of the app by client navigation, a static file by a full page load. */
function Go({
  href,
  reload,
  linkRef,
  className,
  children,
}: {
  href: string;
  reload?: boolean;
  linkRef: Ref<HTMLAnchorElement>;
  className: string;
  children: ReactNode;
}) {
  return reload ? (
    <a ref={linkRef} className={className} href={href}>
      {children}
    </a>
  ) : (
    <Link ref={linkRef} className={className} href={href}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ the word */

/** Replaces the stage's letters with one span per letter of `text`. */
function spell(word: HTMLElement, text: string): HTMLSpanElement[] {
  word.replaceChildren();
  return [...text].map((c) => {
    const s = document.createElement("span");
    s.className = c === "/" ? "nf-ch is-slash" : "nf-ch";
    s.textContent = c;
    word.append(s);
    return s;
  });
}

/** Shrinks the address until it fits its stage on one line. */
function fit(word: HTMLElement) {
  const stage = word.parentElement?.clientWidth ?? 0;
  word.style.setProperty("--fs", `${WORD_REM}rem`);
  const width = word.scrollWidth;
  const px = parseFloat(getComputedStyle(word).fontSize);
  if (!stage || !width) return;
  const fitted = Math.max(
    WORD_MIN_PX,
    Math.min(px, px * (stage / width) * 0.98),
  );
  word.style.setProperty("--fs", `${fitted}px`);
}

/**
 * Turns the typed address into the corrected one: letters that stay or move glide to
 * their place (a swapped one hops), extra ones fall off, missing ones drop in.
 */
function morph(
  word: HTMLElement,
  from: string,
  to: string,
  letters: HTMLSpanElement[],
  map: number[],
  used: Set<number>,
  moved: Set<number>,
  animate: boolean,
) {
  const before = letters.map((s) => s.getBoundingClientRect());
  const box = word.getBoundingClientRect();
  const next = spell(word, to);
  fit(word);
  next.forEach((s, j) => {
    if (moved.has(j) || !used.has(j)) s.classList.add("is-new");
  });
  if (!animate || typeof word.animate !== "function") return;
  const after = next.map((s) => s.getBoundingClientRect());
  const chars = [...from];
  map.forEach((j, i) => {
    const was = before[i]!;
    if (j < 0) {
      const gone = document.createElement("span");
      gone.className = "nf-ch is-gone";
      gone.textContent = chars[i]!;
      gone.style.left = `${was.left - box.left}px`;
      word.append(gone);
      gone.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "translateY(0.6em) rotate(18deg)" },
        ],
        { duration: 520, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" },
      ).onfinish = () => gone.remove();
      return;
    }
    const now = after[j]!;
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    const hop = (Math.abs(dx) > 1 || Math.abs(dy) > 1) && i !== j;
    next[j]!.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        ...(hop
          ? [
              {
                transform: `translate(${dx / 2}px, ${dy / 2 - 16}px)`,
                offset: 0.5,
              },
            ]
          : []),
        { transform: "none" },
      ],
      { duration: 640, easing: "cubic-bezier(.3,.7,.2,1)", delay: 80 },
    );
  });
  next.forEach((s, j) => {
    if (used.has(j)) return;
    s.animate(
      [
        { opacity: 0, transform: "translateY(-0.5em) scale(0.6)" },
        { opacity: 1, transform: "none" },
      ],
      {
        duration: 420,
        delay: 380,
        easing: "cubic-bezier(.2,.8,.2,1)",
        fill: "backwards",
      },
    );
  });
}
