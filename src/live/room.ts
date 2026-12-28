/**
 * A room for two, opened by a link. Each phone keeps saying everything about itself: when something changes, and
 * every few seconds besides. So a lost message is made good by the next one, and coming back after a dropped
 * connection needs nothing special. The room knows nothing about the game being played in it.
 *
 * Nothing typed by a player goes through here, no names and no messages. Players can be 14.
 */
export type Said<P> = {
  /** Made up for this tab. It says nothing about the player. */
  who: string;
  /** Who they are playing with, once they have found each other. */
  to?: string;
  /** Always growing, so a late message never undoes a newer one. */
  n: number;
  waves: number;
  play: P;
  /** Closing the page. They may only be reloading it. */
  bye?: true;
};
/** Carries messages to everyone else with the same code. */
export type Line = { send: (msg: unknown) => void; close: () => void };
export type OpenLine = (code: string, on: { hear: (msg: unknown) => void; up: (connected: boolean) => void }) => Line;

export const EVERY = 3000;
/** Nothing heard for this long: they have gone. */
export const GONE = 11000;
/** After a goodbye, long enough to reload the page. */
const GRACE = 5000;

export type RoomView<P> = {
  connected: boolean;
  mine: P;
  /** The last thing the friend said, even if they have gone since. */
  theirs?: P;
  here: boolean;
  /** Two others are already playing here. */
  full: boolean;
  /** Goes up each time they wave. */
  waves: number;
  /** One of the two is always first, and both agree which. */
  first: boolean;
};

export class Room<P> {
  private line: Line;
  private me: Said<P>;
  private friend?: Said<P>;
  private heard = -Infinity;
  private busy = -Infinity;
  private connected = false;
  private timer: ReturnType<typeof setInterval>;
  private tell = new Set<() => void>();
  view: RoomView<P>;

  constructor(code: string, open: OpenLine, start: { who: string; play: P }, private readonly fits: (play: unknown) => play is P) {
    this.me = { ...start, n: 0, waves: 0 };
    this.view = this.look();
    this.line = open(code, {
      hear: (msg) => this.hear(msg),
      up: (connected) => {
        this.connected = connected;
        if (connected) this.send();
        this.update();
      },
    });
    this.timer = setInterval(() => {
      this.send();
      this.update();
    }, EVERY);
  }
  subscribe = (f: () => void) => {
    this.tell.add(f);
    return () => void this.tell.delete(f);
  };
  say(play: Partial<P>) {
    this.me = { ...this.me, play: { ...this.me.play, ...play } };
    this.send();
    this.update();
  }
  wave() {
    this.me = { ...this.me, waves: this.me.waves + 1 };
    this.send();
  }
  /** Back in the page after a goodbye that turned out not to be one. */
  back() {
    this.send();
  }
  leave() {
    if (this.connected) this.line.send({ ...this.stamp(), bye: true });
  }
  close() {
    this.leave();
    clearInterval(this.timer);
    this.tell.clear();
    this.line.close();
  }

  private stamp() {
    return (this.me = { ...this.me, n: Math.max(this.me.n + 1, Date.now()) });
  }
  private send() {
    if (this.connected) this.line.send(this.stamp());
  }
  private hear(msg: unknown) {
    const said = msg as Said<P>;
    if (!said || typeof said.who !== "string" || typeof said.n !== "number" || typeof said.waves !== "number" || said.who === this.me.who || !this.fits(said.play)) return;
    const now = Date.now();
    const known = this.friend?.who === said.who;
    if (said.to && said.to !== this.me.who) {
      // Playing with somebody else.
      this.busy = now;
      if (known) this.lose();
      return this.update();
    }
    if (!known && this.friend && this.isHere()) return;
    if (known && said.n <= this.friend!.n) return;
    const news = !known || !this.isHere();
    this.friend = said;
    this.heard = said.bye ? now - GONE + GRACE : now;
    this.busy = -Infinity;
    this.me = { ...this.me, to: said.who };
    // Tell a new arrival about yourself at once.
    if (news && !said.bye) this.send();
    this.update();
  }
  private lose() {
    this.friend = undefined;
    this.heard = -Infinity;
    this.me = { ...this.me, to: undefined };
  }
  private isHere = () => !!this.friend && Date.now() - this.heard < GONE;
  private look(): RoomView<P> {
    return {
      connected: this.connected,
      mine: this.me.play,
      theirs: this.friend?.play,
      here: this.isHere(),
      full: !this.friend && Date.now() - this.busy < GONE,
      waves: this.friend?.waves ?? 0,
      first: !this.friend || this.me.who < this.friend.who,
    };
  }
  private update() {
    const next = this.look();
    if ((Object.keys(next) as (keyof RoomView<P>)[]).every((k) => next[k] === this.view[k])) return;
    this.view = next;
    this.tell.forEach((f) => f());
  }
}

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
/** Long enough that nobody finds a room by guessing. */
export const newCode = (length = 10) => Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => LETTERS[n % LETTERS.length]).join("");
export const isCode = (code: string) => /^[a-z2-9]{10}$/.test(code);

/** The same number on both phones, from the code and which game it is. */
export function numberFrom(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0 || 1;
}
