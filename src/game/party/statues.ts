/**
 * Statues. Creep up while Medusa has her back to you, and be still when she turns round, or you are stone for a moment. Holding on makes you faster, and
 * the faster you go the longer you take to stop. Both phones have the same turns, so nothing depends on the connection.
 */
import { createRng } from "../rng";

/** Seconds. */
export const TIME = 45;
export const NAPS = { stir: 0.75, /** She is facing you, but she hasn't seen anything yet. */ blink: 0.18 };
const SLOW = 3.6, FAST = 8.4, BUILD = 2.6, STOP = 15;
/** How far you are sent back. */
const BACK = 9, FROZEN = 1.1;

export type Nap = { stir: number; wake: number; sleep: number };
/** When she stirs, looks round, and turns away again. Sometimes she only stirs: `wake` and `sleep` are then the same moment. */
export function naps(seed: number): Nap[] {
  const rng = createRng(seed), all: Nap[] = [];
  for (let t = 1.4 + rng.next() * 1.6; t < TIME + 5; ) {
    const wake = t + NAPS.stir, looks = all.length > 0 && rng.chance(0.22) ? 0 : 1 + rng.next() * 1.2;
    all.push({ stir: t, wake, sleep: wake + looks });
    t = wake + looks + 1.3 + rng.next() * 2.9;
  }
  return all;
}
export type Sleeper = "asleep" | "stirring" | "awake";
export function sleeper(all: Nap[], t: number): Sleeper {
  const nap = all.find((n) => t < n.sleep || (n.wake === n.sleep && t < n.wake));
  return !nap || t < nap.stir ? "asleep" : t < nap.wake ? "stirring" : "awake";
}

export type Creeper = { /** 0 at the start, 100 at her back. */ far: number; speed: number; /** Can't move again before this. */ held: number; caught: number; done?: number };
export const newCreeper = (): Creeper => ({ far: 0, speed: 0, held: 0, caught: 0 });
export function creep(c: Creeper, all: Nap[], t: number, dt: number, go: boolean): Creeper {
  if (c.done !== undefined) return c;
  if (t < c.held) return { ...c, speed: 0 };
  const speed = go ? Math.min(FAST, Math.max(SLOW, c.speed) + BUILD * dt) : Math.max(0, c.speed - STOP * dt);
  const seen = sleeper(all, t) === "awake" && sleeper(all, t - NAPS.blink) === "awake";
  if (seen && speed > 0) return { far: Math.max(0, c.far - BACK), speed: 0, held: t + FROZEN, caught: c.caught + 1 };
  const far = Math.min(100, c.far + speed * dt);
  return { ...c, speed, far, ...(far >= 100 ? { done: t } : {}) };
}

/** Plays by itself. `wits`, 0 to 1, is how soon it notices, and how rarely it isn't looking. */
export function autoCreep(seed: number, wits: number) {
  const rng = createRng(seed), notices = 0.44 - wits * 0.1;
  const slips = new Map<number, number>();
  return (all: Nap[], t: number) => {
    const nap = all.find((n) => t < n.sleep + 0.48 - wits * 0.08);
    if (!nap) return true;
    if (!slips.has(nap.stir)) slips.set(nap.stir, rng.chance(0.19 - wits * 0.06) ? 0.7 : rng.next() * 0.3);
    return t < nap.stir + notices + slips.get(nap.stir)!;
  };
}

export type Crept = { far: number; done?: number };
/** Whoever got there first, or was nearer when time was up. */
export function creptBest(mine: Crept, theirs: Crept): "you" | "them" | "draw" {
  const a = mine.done ?? 1000 - mine.far, b = theirs.done ?? 1000 - theirs.far;
  return Math.abs(a - b) < 0.05 ? "draw" : a < b ? "you" : "them";
}
