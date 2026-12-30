// The rules of The Corporate Ladder: two ledges on every row, and you jump to the left one or the right one. No pictures in here, so it can be played thousands of times in a test.
export const STEP = 1.35, PER = 8, FLOORS = 6, TOP = PER * FLOORS, COLS = [-1.4, 0, 1.4], NEED = 5, FLY = 4, SEE = 7.2;
// Somebody who hardly ever plays games should get to the top in a try or two: each fall makes it kinder, and he keeps the floor he got to.
const LEVEL = { gentle: { from: .14, to: .24, block: .16, fall: 6.5, warn: 1.6, down: 0 }, easy: { from: .2, to: .36, block: .24, fall: 5, warn: 1.4, down: 1 }, normal: { from: .3, to: .52, block: .32, fall: 3.8, warn: 1.2, down: 1 }, hard: { from: .65, to: 1.2, block: .5, fall: 2.2, warn: .85, down: 1 } };
export const JUMP = .24, FALL = 7;
/** Rows are counted from 0, the pavement. what: "" safe, "guard" somebody is in the way, "spring" throws you up two rows. chip: worth catching. */
export class Climb {
  /** from: the row he starts on, the first one of the floor he got to last time. */
  constructor({ seed = 1, level = "normal", from = 0 } = {}) {
    Object.assign(this, { t: 0, over: false, won: false, said: [], L: LEVEL[level] ?? LEVEL.normal, s: (seed % 2147483646) + 1, low: -1.7, chips: 0, got: 0, hurt: 0, drops: [], nextDrop: 5, started: false, n: 0 });
    for (let i = 0; i < 5; i++) this.rnd(); this.rows = [[{ c: 1, what: "" }]]; let last = 0;
    for (let r = 1; r < TOP; r++) { const pair = [[0, 1], [1, 2], [0, 2]][Math.floor(this.rnd() * 3)], floor = Math.floor((r - 1) / PER), a = { c: pair[0], what: "" }, b = { c: pair[1], what: "" }, bad = this.rnd() < .5 ? a : b, good = bad === a ? b : a;
      // Never two blocked in a row for long: after three there's always a free one, and the first two rows are friendly.
      if (r > 2 && last < 3 && this.rnd() < this.L.block + .12 * r / TOP) { bad.what = "guard"; last++; } else last = 0;
      if (floor === 2 && !bad.what && this.rnd() < .55 && r < TOP - 3) good.what = "spring";
      const p = this.rnd(); if (p < (floor === 4 ? .8 : .42)) (bad.what || this.rnd() < .6 ? good : bad).chip = true; this.rows.push([a, b]); }
    this.rows.push([{ c: 1, what: "window" }]); this.you = { r: 0, side: 0, x: 0, y: 0, stun: 0, jump: 0, fly: 0, from: null, to: null }; if (from > 0) { const y = this.you, R = this.rows[from]; for (const l of R) { l.what = ""; l.chip = false; } Object.assign(y, { r: from, x: COLS[R[0].c], y: from * STEP }); this.low = y.y - 1.7; }
  }
  rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  say(what, more = {}) { this.said.push({ what, ...more }); }
  ledge(r, side) { const R = this.rows[r]; return R[Math.min(side, R.length - 1)]; }
  get busy() { return this.over || this.you.stun > 0 || this.you.jump > 0 || this.you.fly > 0; }
  /** -1 is the left ledge of the next row, 1 the right one. A tap that comes a moment early is kept. */
  go(d) { if (this.over) return false; if (this.busy) { this.keep = this.you.jump > 0 ? { d, t: .2 } : null; return false; } this.started = true; const r = this.you.r + 1; this.leap(r, this.rows[r].length < 2 ? 0 : d < 0 ? 0 : 1); return true; }
  leap(r, side, long = JUMP) { const y = this.you, l = this.ledge(r, side); y.from = [y.x, y.y]; y.to = [COLS[l.c], r * STEP]; y.r = r; y.side = side; y.jump = y.long = long; this.say("jump", { r, d: Math.sign(y.to[0] - y.from[0]) }); }
  knock(why) { const y = this.you; this.hurt++; const to = Math.max(0, y.r - this.L.down), R = this.rows[to]; let side = 0; if (R.length > 1) side = R[0].what === "guard" ? 1 : R[1].what === "guard" ? 0 : COLS[R[0].c] === y.x ? 0 : 1; this.say("ouch", { why, r: y.r }); this.leap(to, side, .42); y.stun = .3; y.hit = true; this.chips = Math.max(0, this.chips - 1); this.keep = null; }
  land() {
    const y = this.you, l = this.ledge(y.r, y.side); y.x = y.to[0]; y.y = y.to[1]; if (y.hit) { y.hit = false; this.say("land", { hurt: true }); return; }
    if (y.r === TOP) { this.over = this.won = true; this.say("window"); return; }
    if (l.what === "guard") { l.angry = this.t; this.knock("guard"); return; } this.say("land", {});
    if (l.chip) { l.chip = false; this.chips++; this.got++; this.say("chip", { n: this.chips, r: y.r }); if (this.chips >= NEED) { this.chips = 0; this.fly(FLY); return; } }
    if (l.what === "spring") { this.say("spring", { r: y.r }); this.fly(2, .42); }
  }
  /** Up several rows at once. Nothing can touch him while he does. */
  fly(n, long = .95) { const y = this.you, r = Math.min(TOP - 1, y.r + n), R = this.rows[r], side = R[0].what === "guard" ? 1 : 0; for (let q = y.r + 1; q <= r; q++) for (const l of this.rows[q]) if (l.chip && n > 2) { l.chip = false; this.got++; } if (n > 2) this.say("fly", { r }); this.leap(r, side, long); y.jump = 0; y.fly = y.long = long; this.drops.length = 0; }
  step(dt) {
    if (this.over) return; const y = this.you, L = this.L, high = y.y / STEP / TOP; if (this.started) this.t += dt;
    if (this.keep && (this.keep.t -= dt) <= 0) this.keep = null; y.stun = Math.max(0, y.stun - (y.jump > 0 ? 0 : dt));
    if (y.jump > 0 || y.fly > 0) { const k0 = y.fly > 0 ? "fly" : "jump"; y[k0] -= dt; const k = Math.min(1, 1 - Math.max(0, y[k0]) / y.long); y.x = y.from[0] + (y.to[0] - y.from[0]) * k; y.y = y.from[1] + (y.to[1] - y.from[1]) * k + Math.sin(k * Math.PI) * (k0 === "fly" ? .1 : .42); if (y[k0] <= 0) { y[k0] = 0; this.land(); } }
    if (this.over) return; if (this.keep && !this.busy) { const d = this.keep.d; this.keep = null; this.go(d); }
    // the picture climbs by itself, and faster the higher he is; if he's near the top of it, it hurries after him
    if (this.started) { this.low += (L.from + (L.to - L.from) * Math.min(1, high)) * STEP * dt; const want = y.y - 2.4; if (this.low < want) this.low += (want - this.low) * Math.min(1, dt * 5); }
    this.low = Math.min(this.low, TOP * STEP - 4.4); if (y.y < this.low - .15 && !(y.jump > 0) && !(y.fly > 0)) { this.over = true; this.say("fell", { r: y.r }); return; }
    // things that come down
    this.nextDrop -= this.started ? dt : 0; if (this.nextDrop <= 0 && y.r < TOP - 2) { this.nextDrop = L.fall * (.75 + this.rnd() * .5) * (1 - .3 * high); const next = this.rows[y.r + 1], free = next.filter((l) => l.what !== "guard").map((l) => l.c), mine = COLS.indexOf(y.to?.[0] ?? 0), c = this.rnd() < .72 ? mine : Math.floor(this.rnd() * 3); if (free.some((f) => f !== c) || free.length > 1) { this.drops.push({ id: ++this.n, c, y: this.low + SEE + 1.2, wait: L.warn, floor: Math.min(FLOORS - 1, Math.floor(y.r / PER)) }); this.say("warn", { c, id: this.n }); } }
    for (const d of this.drops.slice()) { if (d.wait > 0) { d.wait -= dt; d.y = this.low + SEE + 1.2; if (d.wait <= 0) this.say("drop", { id: d.id }); continue; } const was = d.y; d.y -= FALL * dt; if (!d.hit && y.fly <= 0 && y.stun <= 0 && !y.hit && Math.abs(COLS[d.c] - y.x) < .5 && was > y.y + .2 && d.y <= y.y + 1.15) { d.hit = true; this.say("smack", { id: d.id }); this.knock("drop"); } if (d.y < this.low - 2) this.drops.splice(this.drops.indexOf(d), 1); }
  }
}
