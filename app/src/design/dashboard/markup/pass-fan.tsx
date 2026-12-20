"use client";

/**
 * The running mandates, held like a hand of cards: upright boarding passes fanned from left to right. The front one is
 * read in full; each one behind shows a little less of itself. Flipping tucks the front pass to the back (click a pass
 * behind, the arrows, the arrow keys, or swipe the front one away). The front pass is the selected mandate, so opening
 * a mandate from elsewhere brings its pass forward.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { View } from "../view";

type Row = View["listRows"][number];

/** How many passes show behind the front one; any more wait out of sight under the last. */
const BEHIND = 3;
/** How long a pass takes to go round to the back, matching the keyframes in the theme. */
const TURN = 460;
/** How far the front pass must be pulled before letting go turns the hand. */
const PULL = 60;

export function PassFan({ rows }: { rows: Row[] }) {
  const n = rows.length;
  const at = Math.max(0, rows.findIndex((row) => row.on));
  const depthOf = (index: number) => (index - at + n) % n;

  const [moving, setMoving] = useState<{ ids: number[]; how: "tuck" | "draw" } | null>(null);
  const hand = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const drag = useRef<{ x: number; y: number; dx: number; card: HTMLElement; held: boolean } | null>(null);
  const dragged = useRef(false);
  const refocus = useRef(false);

  /** Turns the hand so that the pass at `to` is in front. */
  const turn = (to: number, asked: "tuck" | "draw") => {
    const row = rows[to];
    if (!row || to === at) return;
    // The very last pass (of three or more) is quicker to draw round than to send every other one back.
    const how = n > 2 && depthOf(to) === n - 1 ? "draw" : asked;
    // Forwards, every pass in front of the chosen one goes round to the back. Backwards, the last one comes round.
    const ids = how === "draw" ? [row.id] : rows.filter((_, index) => depthOf(index) < depthOf(to)).map((r) => r.id);
    refocus.current = !!hand.current?.contains(document.activeElement);
    clearTimeout(timer.current);
    setMoving({ ids, how });
    timer.current = setTimeout(() => setMoving(null), TURN);
    row.show();
  };
  const next = () => turn((at + 1) % n, "tuck");
  const previous = () => turn((at - 1 + n) % n, "draw");

  useEffect(() => () => clearTimeout(timer.current), []);

  // Keyboard focus stays with the front pass.
  useEffect(() => {
    if (refocus.current) hand.current?.querySelector<HTMLElement>('[data-d="0"]')?.focus({ preventScroll: true });
    refocus.current = false;
  }, [at]);

  // Left and right flip through the passes, unless a window is open or something is being typed.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (n < 2 || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (document.querySelector(".app .scrim") || (event.target as HTMLElement).closest("input, textarea, select, [role=listbox], [role=menu]")) return;
      event.preventDefault();
      if (event.key === "ArrowRight") next();
      else previous();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const down = (event: PointerEvent) => {
    dragged.current = false;
    const card = (event.target as HTMLElement).closest<HTMLElement>('.bp[data-d="0"]');
    drag.current = card && n > 1 && event.button === 0 ? { x: event.clientX, y: event.clientY, dx: 0, card, held: false } : null;
  };
  const move = (event: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.dx = event.clientX - d.x;
    if (!d.held) {
      // A mostly upward or downward move is the page being scrolled, not a pass being pulled.
      if (Math.abs(d.dx) < 8 || Math.abs(d.dx) < Math.abs(event.clientY - d.y)) return;
      d.held = true;
      dragged.current = true;
      d.card.setPointerCapture(event.pointerId);
      d.card.style.transition = "none";
    }
    d.card.style.transform = `translateX(${d.dx}px) rotate(${d.dx / 40}deg)`;
  };
  const up = (event: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.held) return;
    d.card.style.transition = "";
    d.card.style.transform = "";
    if (event.type === "pointercancel") return;
    if (d.dx < -PULL) {
      // The tuck starts from where the finger let go.
      d.card.style.setProperty("--dx", `${d.dx}px`);
      setTimeout(() => d.card.style.removeProperty("--dx"), TURN);
      next();
    } else if (d.dx > PULL) previous();
  };

  return (
    <div className="fan" data-n={Math.min(n, BEHIND + 1)}>
      <div className="fan-hand" ref={hand} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {rows.map((row, index) => {
          const depth = depthOf(index);
          const front = depth === 0;
          return (
            <button
              key={row.id}
              type="button"
              className={`bp${moving?.ids.includes(row.id) ? ` ${moving.how}` : ""}${row.fresh ? " fresh" : ""}`}
              data-d={Math.min(depth, BEHIND)}
              data-out={depth > BEHIND || undefined}
              style={{ zIndex: n - depth } as CSSProperties}
              tabIndex={front ? 0 : -1}
              aria-hidden={front ? undefined : true}
              aria-haspopup={front ? "dialog" : undefined}
              aria-label={front ? `Open ${row.name}` : `Show ${row.name}`}
              onClick={() => {
                if (dragged.current) return;
                if (front) row.pick();
                else turn(index, "tuck");
              }}
            >
              <Pass row={row} />
            </button>
          );
        })}
      </div>
      {n > 1 && (
        <div className="fan-nav">
          <button type="button" className="round sm" onClick={previous} aria-label="Previous pass">
            <Chevron d="M12 5l-5 5 5 5" />
          </button>
          {n <= 8 ? (
            <span className="fan-dots">
              {rows.map((row, index) => (
                <button key={row.id} type="button" className={index === at ? "on" : ""} aria-label={`Show ${row.name}`} aria-current={index === at || undefined} onClick={() => turn(index, "tuck")} />
              ))}
            </span>
          ) : (
            <span className="fan-count num">
              {at + 1} of {n}
            </span>
          )}
          <button type="button" className="round sm" onClick={next} aria-label="Next pass">
            <Chevron d="M8 5l5 5-5 5" />
          </button>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {rows[at] ? `${rows[at].name}, pass ${at + 1} of ${n}` : ""}
      </p>
    </div>
  );
}

const Chevron = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** One boarding pass: who it is from and to, what is left, and on the tear-off where it can pay. */
function Pass({ row }: { row: Row }) {
  return (
    <span className="bp-in">
      <span className="bp-band">
        <span className="bp-brand">
          <svg width="20" height="20" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <rect width="26" height="26" rx="8" fill="#EBFDE8" />
            <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#2E402C" strokeWidth="2.200" strokeLinecap="round" />
            <circle cx="13" cy="13" r="1.800" fill="#2E402C" />
          </svg>
          arche
        </span>
        <span className="bp-status">{row.badge}</span>
      </span>
      <span className="bp-body">
        <span className="bp-name">{row.name}</span>
        <span className="bp-route">
          <span>
            <span className="pass-l">From</span>
            <b>You</b>
          </span>
          <span className="bp-path" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M1 1l10 5-10 5 2.500-5z" />
            </svg>
          </span>
          <span className="bp-to">
            <span className="pass-l">To</span>
            <b>{row.agent}</b>
          </span>
        </span>
        <span>
          <span className="pass-l">Left to spend</span>
          <span className="bp-left num">{row.leftT}</span>
          <span className="meter">
            <i style={{ width: `${row.remainPct}%` }} />
          </span>
        </span>
        <span className="bp-figs">
          <span>
            <span className="pass-l">{row.budgetLabel}</span>
            <span className="num">{row.budgetT}</span>
          </span>
          <span>
            <span className="pass-l">Per payment</span>
            <span className="num">{row.maxT}</span>
          </span>
          <span>
            <span className="pass-l">Ends in</span>
            <span className="num">{row.endsT}</span>
          </span>
        </span>
      </span>
      <span className="bp-stub">
        <span className="bp-where">
          <span className="pass-l">Can pay</span>
          <span>{row.where}</span>
        </span>
        <span className="bp-bars" aria-hidden="true">
          {Array.from({ length: 44 }, (_, i) => (
            <i key={i} style={{ width: `${1 + ((row.id * 7 + i * 13 + ((i * i) % 11)) % 3)}px` }} />
          ))}
        </span>
      </span>
      {/* Down the right edge, the part still showing when the pass is behind another. */}
      <span className="bp-spine" aria-hidden="true">
        <span>{row.name}</span>
        <b className="num">{row.leftT}</b>
      </span>
    </span>
  );
}
