import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent } from "react";
import { driftColors, driftTier } from "../../game/rally/handling";
import { items, itemLook, type Item } from "../../game/rally/items";
import type { Race } from "../../game/rally/race";
import { ItemIcon } from "./ItemIcon";

/** How far, in pixels, a thumb slides from where it landed to turn the wheel all the way. */
const REACH = 46;
/** A thumb is never quite still: this much either side counts as straight on. */
const STILL = 5;
export const steerFrom = (dx: number) => {
  const far = Math.abs(dx) - STILL;
  return far <= 0 ? 0 : Math.sign(dx) * Math.min(1, far / (REACH - STILL));
};

/** What someone new to the race is being shown now. Each goes away for good once they have done it. */
export type Lesson = "steer" | "drift" | "release" | "item" | null;

/**
 * For thumbs. The kart drives itself forward, so there are only two jobs: one thumb steers from wherever it lands,
 * the other presses Drift and the item. A second finger anywhere on the road drifts as well.
 */
export function ThumbSteering({ stick, keys, teach }: { stick: MutableRefObject<number>; keys: MutableRefObject<Set<string>>; teach: boolean }) {
  const zone = useRef<HTMLDivElement>(null),
    wheel = useRef<HTMLDivElement>(null);
  const thumb = useRef<{ id: number; x: number } | null>(null),
    second = useRef<number | null>(null);
  useEffect(() => {
    // Stops iPhones going back a page, zooming in or selecting while someone steers. React's own listeners can't.
    const still = (e: TouchEvent) => e.cancelable && e.preventDefault();
    const node = zone.current!;
    node.addEventListener("touchstart", still, { passive: false });
    node.addEventListener("touchmove", still, { passive: false });
    return () => {
      node.removeEventListener("touchstart", still);
      node.removeEventListener("touchmove", still);
      stick.current = 0;
      keys.current.delete("second");
    };
  }, [stick, keys]);
  function show(x: number, y: number | null, dx: number) {
    const s = wheel.current!.style;
    s.setProperty("--turn", `${Math.max(-REACH, Math.min(REACH, dx))}px`);
    if (y !== null) {
      s.left = `${x}px`;
      s.top = `${y}px`;
    }
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (thumb.current) {
      second.current = e.pointerId;
      keys.current.add("second");
      return;
    }
    thumb.current = { id: e.pointerId, x: e.clientX };
    wheel.current!.classList.add("is-held");
    show(e.clientX, e.clientY, 0);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const t = thumb.current;
    if (t?.id !== e.pointerId) return;
    // The middle follows a thumb that goes further than it needs to, so turning back always answers at once.
    const dx = e.clientX - t.x;
    if (Math.abs(dx) > REACH) t.x = e.clientX - Math.sign(dx) * REACH;
    stick.current = steerFrom(e.clientX - t.x);
    show(t.x, e.clientY, e.clientX - t.x);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (second.current === e.pointerId) {
      second.current = null;
      keys.current.delete("second");
    }
    if (thumb.current?.id !== e.pointerId) return;
    thumb.current = null;
    stick.current = 0;
    wheel.current!.classList.remove("is-held");
    wheel.current!.removeAttribute("style");
  }
  return (
    <div ref={zone} className="race-road" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
      <div ref={wheel} className={"race-wheel" + (teach ? " is-teaching" : "")}>
        <i />
        {teach && <span className="race-tip">Slide your thumb to steer</span>}
      </div>
    </div>
  );
}

/** Drift and the item, for whichever thumb isn't steering. With a keyboard they show their keys instead. */
export function RaceButtons({ race, held, rolling, revving, touch, lesson, press }: {
  race: Race;
  held: Item | null;
  rolling: boolean;
  revving: boolean;
  touch: boolean;
  lesson: Lesson;
  press: (what: "drift" | "drop", down: boolean) => void;
}) {
  const car = race.cars[0],
    tier = driftTier(race.charge),
    look = held && itemLook(held, race.track);
  const hold = (what: "drift" | "drop") => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      press(what, true);
    },
    onPointerUp: () => press(what, false),
    onPointerCancel: () => press(what, false),
    onLostPointerCapture: () => press(what, false),
  });
  const ring = { "--full": race.charge, "--spark": driftColors[tier] } as CSSProperties;
  const word = revving ? "Rev" : tier ? "Let go" : "Drift";
  return (
    <div className="race-buttons">
      <button
        className={"race-item" + (held ? " is-held" : "") + (rolling ? " is-rolling" : "")}
        aria-label={rolling ? "Opening the box" : look ? `${look.name}. ${look.description}` : "No item yet"}
        disabled={!held || rolling}
        style={look && !rolling ? { background: look.color } : undefined}
        {...hold("drop")}
      >
        {held ? <ItemIcon kind={held} ball={look?.ball} /> : <BoxIcon />}
        {held && !rolling && <b>{items[held][0]}</b>}
        {held && !rolling && (car.window > 0 || car.uses > 1) && <em>{car.window ? Math.ceil(car.window) + "s" : "×" + car.uses}</em>}
        {!touch && <kbd>E</kbd>}
        {lesson === "item" && <span className="race-tip">{touch ? "Tap to use it" : "Press E to use it"}</span>}
      </button>
      <button
        className={"race-drift" + (race.drifting || (revving && race.throttle) ? " is-held" : "") + (tier ? " is-ready" : "") + (revving || lesson === "drift" ? " is-calling" : "")}
        style={ring}
        {...hold("drift")}
      >
        <span>{word}</span>
        {!touch && <kbd>{revving ? "↑" : "Space"}</kbd>}
        {(lesson === "drift" || lesson === "release") && (
          <span className="race-tip">{lesson === "release" ? "Let go for a boost" : touch ? "Hold it round the bend" : "Hold Space round the bend"}</span>
        )}
      </button>
    </div>
  );
}
const BoxIcon = () => (
  <svg viewBox="0 0 48 48" className="rally-icon" aria-hidden="true">
    <path d="M9 17h30v22H9zM6 11h36v8H6zM24 11v28M24 11c-11-1-11-9-5-8 4 1 5 8 5 8s1-7 5-8c6-1 6 7-5 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);

/** True once someone uses a finger, false again when they reach for the keys. */
export function useTouch() {
  const [touch, setTouch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const finger = (e: globalThis.PointerEvent) => e.pointerType === "touch" && setTouch(true);
    const key = (e: KeyboardEvent) => /^(Arrow|Key[WAD]$|Space)/.test(e.code) && setTouch(false);
    window.addEventListener("pointerdown", finger, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", finger, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);
  return touch;
}
