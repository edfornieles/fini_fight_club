/** Daily totals for Honey Trap: how many play, how far they get and for how long (0059_honey_plays.sql). ed, 30 December 2026.
 *  Like visits.ts, nobody is followed: the server hears "add one to this total" and whether it's a phone, and the switch on /privacy turns it off.
 *  Told to people on /privacy: keep the two in step. */
import { isCounted } from "./visits";

export type HoneyThing = "press" | "person" | "start" | "game" | "feast" | "morning" | "damage" | "coup" | "tower" | "comment" | "won" | "lost" | "share" | "want" | "light" | "m1" | "m5" | "m10" | "m20" | "secs"
  /** Getting it open: the page, the Begin button, a wait of 5, 15 or 45 seconds for it, a browser that can't draw it at all, and "Try again" shown.
   *  "dropped": the phone's browser closed the page during play, told when they come back (0060). */
  | "open" | "ready" | "w5" | "w15" | "w45" | "nogl" | "stuck" | "dropped";
/** The parts of the story worth counting, by the game's own names for them. */
const PARTS: readonly string[] = ["game", "feast", "morning", "damage", "coup", "tower", "comment"];
const LONG = [[60, "m1"], [300, "m5"], [600, "m10"], [1200, "m20"]] as const;
const WAIT = [[5, "w5"], [15, "w15"], [45, "w45"]] as const;
const KEY = "fini.honeytrap.counted.v1";

export function countHoney(what: HoneyThing, much = 1) {
  if (!isCounted()) return;
  void fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/honey_count`, {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, "content-type": "application/json" },
    body: JSON.stringify({ what, phone: matchMedia("(pointer: coarse)").matches, much }),
  }).catch(() => undefined);
}

/** One play, from opening the page to leaving it. Each thing counts once in a play, however often it happens. */
export class Play {
  private done = new Set<string>();
  private secs = 0;
  private unsent = 0;
  private was = 0;
  private light = false;
  private waited = 0;
  constructor(private count: (what: HoneyThing, much?: number) => void = countHoney) {}

  once(what: HoneyThing) {
    if (this.done.has(what)) return;
    this.done.add(what);
    this.count(what);
  }
  /** The game went to its lighter pictures, perhaps before Begin: it only counts once they're playing, so it's a share of the plays. */
  lighter() {
    this.light = true;
    if (this.done.has("start")) this.once("light");
  }
  /** The game's page is opening. `gl`: this browser can draw it. */
  opened(gl: boolean) {
    this.once("open");
    if (!gl) this.once("nogl");
  }
  /** About once a second until Begin is there. Only time spent looking at it counts as waiting. */
  loading(ready: boolean, seen: boolean) {
    if (this.done.has("ready") || !this.done.has("open")) return;
    if (ready) return this.once("ready");
    if (seen) this.waited++;
    for (const [s, what] of WAIT) if (this.waited >= s) this.once(what);
  }
  /** About once a second. `part` is the piece of the story they're in, or undefined on the first card. `seen`: the game is on their screen. */
  tick(part: string | undefined, seen: boolean, now = Date.now()) {
    const gone = Math.min(2, Math.max(0, (now - this.was) / 1000)); // a gap is a phone that was asleep, not somebody playing
    this.was = now;
    if (!part) return;
    if (!this.done.has("start")) {
      this.once("start");
      if (this.light) this.once("light");
      try { if (!localStorage.getItem(KEY)) { localStorage.setItem(KEY, "1"); this.once("person"); } } catch { /* storage is blocked: the play still counts */ }
    }
    if (PARTS.includes(part)) this.once(part as HoneyThing);
    if (!seen) return;
    this.secs += gone;
    this.unsent += gone;
    for (const [s, what] of LONG) if (this.secs >= s) this.once(what);
    if (this.unsent >= 60) this.send();
  }
  /** Also when they look away or leave, because the page may not be there a moment later. */
  send() {
    const n = Math.round(this.unsent);
    if (n < 1) return;
    this.unsent = 0;
    this.count("secs", n);
  }
}
