// The rules of the chip rain, with no pictures in them. Chips fall from the sky and so does trouble. x is left and right; everything arrives on the line where she stands.
import { random } from "./crowd.js";
export const LONG = 30, LAST = 5, EDGE = .95, SMALL = .32, BIG = .54, BODY = .25, WORTH = { gold: 1, green: 5, diamond: 20 }, BAD = { burnt: 1, bomb: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LANES = [-.88, -.44, 0, .44, .88];
export const times = (combo) => Math.min(6, 1 + Math.floor(combo / 6));
export class Rain {
  constructor({ seed = 1, level = "normal" } = {}) {
    this.r = random(seed); for (let i = 0; i < 5; i++) this.r(); this.k = { easy: .84, normal: 1, hard: 1.16 }[level]; this.mean = { easy: .55, normal: 1, hard: 1.35 }[level]; this.t = 0; this.over = false; this.said = []; this.items = []; this.n = 0;
    this.you = { x: 0, want: 0, v: 0, size: SMALL, big: 0, stun: 0, safe: 0 }; this.combo = 0; this.top = 0; this.chips = 0; this.caught = 0; this.dropped = 0; this.hits = 0; this.next = .4; this.aim = 0; this.queue = [];
  }
  say(what, more) { this.said.push({ what, ...more }); }
  get shower() { return this.t > LONG - LAST; }
  /** How far into the storm we are, from 0 to 1. */
  get heat() { return Math.min(1, this.t / 24); }
  kind() { const p = this.r(), L = this.heat; return p < .04 + L * .07 ? "diamond" : p < .2 + L * .18 ? "green" : "gold"; }
  toss(kind, x, wait = 0) { this.queue.push({ kind, x: clamp(x, -EDGE, EDGE), at: this.t + wait }); }
  /** One burst from the sky. Every one of them can be followed or dodged by hand. Gives back how long it takes to fall. */
  burst() {
    const r = this.r, L = this.heat, from = this.aim, step = (d) => (this.aim = clamp(from + d, -.88, .88)), side = from > 0 ? -1 : 1, bad = () => (r() < .45 + L * .25 ? "bomb" : "burnt"), p = r();
    if (this.t > 4 && r() < (.34 + L * .22) * this.mean) this.toss(bad(), this.you.x + (r() - .5) * .16, .1 + r() * .25); // one that falls right where she stands: keep moving
    if (this.t > 5 && p < (.1 + L * .1) * this.mean) { // a wall with a way through, and something nice in the gap
      const gap = Math.floor(r() * 4), x = (LANES[gap] + LANES[gap + 1]) / 2; LANES.forEach((l, i) => { if (i !== gap && i !== gap + 1) this.toss("bomb", l, .25); }); for (let i = 0; i < 3; i++) this.toss(i === 1 ? (L > .4 ? "diamond" : "green") : "gold", x + (i - 1) * .16, .25 + i * .07); this.aim = x; return .85;
    }
    if (p < .4) { const n = 4 + Math.round(L * 2), a = from, b = step(side * (.6 + r() * .7)); const trap = this.t > 6 && Math.abs(b - a) > .8 && r() < .55 * this.mean ? n >> 1 : -1; for (let i = 0; i < n; i++) this.toss(i === trap ? bad() : i === n - 1 ? this.kind() : "gold", a + (b - a) * i / (n - 1), i * .12); if (this.t > 3 && r() < .75 * this.mean) this.toss(bad(), clamp(b + Math.sign(b - a) * .55, -EDGE, EDGE) === EDGE * Math.sign(b - a) && Math.abs(b) > .45 ? a : b + Math.sign(b - a) * .55, n * .12); return n * .12 + .16; } // a ribbon to follow, with trouble past the end
    if (p < .62) { const x = step((r() * 2 - 1) * .85); for (let i = 0; i < 3; i++) this.toss(this.kind(), x + (i - 1) * .17, i * .05); if (this.t > 3 && r() < .6 * this.mean) this.toss(bad(), x + (x > 0 ? -.62 : .62), .02); return .42; } // a handful, and a decoy beside it
    if (p < .8) { const x = step((r() * 2 - 1) * .8), good = this.kind(); this.toss("gold", x); this.toss(good === "gold" ? "green" : good, x, .16); if (this.t > 4 && r() < .8 * this.mean) for (const d of [-1, 1]) if (Math.abs(x + d * .5) < EDGE + .1) this.toss(bad(), x + d * .5, .08); return .45; } // something good, squeezed between two bad
    const n = 6; let x = from; for (let i = 0; i < n; i++) { x = clamp(from + Math.sin(i / (n - 1) * 6.28) * .5 * side, -.9, .9); this.toss(this.kind(), x, i * .14); } this.aim = x; return .95; // a wiggle
  }
  step(dt) {
    if (this.over) return; const y = this.you, r = this.r; this.t += dt; for (const n of ["stun", "big", "safe"]) y[n] = Math.max(0, y[n] - dt); y.size += ((y.big > 0 ? BIG : SMALL) - y.size) * Math.min(1, dt * 9);
    y.want = clamp(y.want, -EDGE, EDGE); const a = clamp((y.want - y.x) * 18, -4.6, 4.6) * (y.stun > 0 ? .3 : 1); y.v += (a - y.v) * Math.min(1, dt * 22); y.x = clamp(y.x + y.v * dt, -EDGE, EDGE);
    this.next -= dt; if (this.next <= 0 && this.t < LONG - 1) {
      if (this.shower) { this.next = .09; const p = r(); if (!this.poured) { this.poured = 1; this.say("shower"); } this.toss(p < .04 * this.mean ? "bomb" : p < .1 ? "diamond" : p < .32 ? "green" : "gold", (r() * 2 - 1) * EDGE); }
      else { this.next = (this.burst() + .34 - this.heat * .26) / this.k; if (r() < .09 && y.big <= 0 && this.t > 5) this.toss("glass", clamp(this.aim + (r() * 2 - 1) * .5, -.9, .9), .2); }
    }
    for (let i = this.queue.length; i--;) { const q = this.queue[i]; if (q.at > this.t) continue; this.queue.splice(i, 1); const it = { ...q, id: this.n++, t: 0, fly: (1.6 - this.heat * .42) / this.k * (q.kind === "bomb" ? 1.04 : 1) }; this.items.push(it); this.say("fall", { it }); }
    for (let i = this.items.length; i--;) { const it = this.items[i]; it.t += dt; if (it.t < it.fly) continue; this.items.splice(i, 1); const chip = WORTH[it.kind], off = it.x - y.x, got = Math.abs(off) < (BAD[it.kind] ? BODY : y.size + .06);
      if (!got) { if (chip) { this.dropped++; if (!this.shower) { if (this.combo >= 6) this.say("lost", { why: "drop" }); this.combo = 0; } } this.say("drop", { it }); continue; }
      if (chip) { this.combo++; this.top = Math.max(this.top, this.combo); this.caught++; const m = times(this.combo), more = chip * m; this.chips += more; this.say("catch", { it, off, more, m }); if (this.combo % 6 === 0 && this.combo <= 30) this.say("combo", { m }); }
      else if (it.kind === "glass") { y.big = 6; this.say("glass", { it, off }); }
      else if (y.safe <= 0) { const less = it.kind === "bomb" ? Math.max(10, Math.round(this.chips * .25)) : 10, was = this.chips; this.chips = Math.max(0, this.chips - less); this.combo = 0; this.hits++; y.stun = it.kind === "bomb" ? .8 : .35; y.safe = it.kind === "bomb" ? 1.5 : .7; this.say(it.kind, { it, off, less: was - this.chips }); } }
    if (this.t >= LONG) { this.over = true; this.say("over"); }
  }
}
