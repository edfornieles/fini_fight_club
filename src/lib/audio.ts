/** Keeping sound alive on phones. An iPhone only lets a page start making sound while a finger is lifting off it, so
 *  anything that first makes a noise later on (an answer arriving, a pack tearing) stayed silent for good. It also stops
 *  the sound when the screen locks, a call comes in, the microphone opens or you look at another tab, and doesn't always
 *  start it again (WebKit bug 263627). So every tap wakes the sound up. The silent switch still does its job. */
type Get = () => AudioContext | null;
const all = new Map<Get, { stale: boolean }>();

/** Start it again unless it is going already. Safari has a state of its own, "interrupted", so don't look for "suspended". */
export function rouse(ctx: AudioContext) {
  const state = ctx.state as string;
  if (state !== "running" && state !== "closed") ctx.resume().catch(() => { /* not until a tap */ });
}

function wake() {
  for (const [get, it] of all) {
    try {
      const ctx = get();
      if (!ctx) continue;
      // Back from another tab it can say it is running and be stuck. Off and on again frees it.
      if (it.stale && ctx.state === "running") {
        ctx.suspend().catch(() => {});
        ctx.resume().catch(() => {});
      } else rouse(ctx);
      it.stale = false;
    } catch { /* no sound here */ }
  }
}

let ready = false;
function listen() {
  if (ready || typeof document === "undefined") return;
  ready = true;
  for (const e of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) for (const it of all.values()) it.stale = true; });
}

/** Wake this one on every tap. `get` gives null when it should stay quiet. Returns a way to stop. */
export function keepAwake(get: Get) {
  all.set(get, { stale: false });
  listen();
  return () => { all.delete(get); };
}
