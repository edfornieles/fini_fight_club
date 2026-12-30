// The rules of Damage Control: nine holes, headlines that pop up, and a reputation that drains. No pictures in here, so it can be tested on its own.
export const LONG = 25, LAST = 5, HOLES = 9;
const LEVEL = { easy: { gap: [1.1, .72], up: [2.8, 2.0], miss: 3, more: .2 }, normal: { gap: [.92, .54], up: [2.4, 1.55], miss: 4, more: .35 }, hard: { gap: [.72, .33], up: [1.7, .95], miss: 5, more: .65 } };
/** Headline kinds: "bad" costs you if it gets away, "twin" bursts into two smaller ones when it's hit, "good" must be left alone. */
export class Damage {
  constructor({ seed = 1, level = "normal", pace = 1 } = {}) { Object.assign(this, { t: 0, rep: 100, over: false, said: [], holes: Array(HOLES).fill(null), next: .35, soon: [], hits: 0, missed: 0, oops: 0, row: 0, best: 0, n: 0, pace, L: LEVEL[level] ?? LEVEL.normal, s: (seed % 2147483646) + 1 }); }
  rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  say(what, more = {}) { this.said.push({ what, ...more }); }
  mix([a, b]) { const k = Math.min(1, this.t / (LONG - 4)); return a + (b - a) * k; }
  pop(kind, near = -1) { const free = this.holes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0); if (!free.length) return; const by = near < 0 ? free : free.filter((i) => Math.abs(i % 3 - near % 3) < 2 && Math.abs((i / 3 | 0) - (near / 3 | 0)) < 2), pick = by.length ? by : free, i = pick[Math.floor(this.rnd() * pick.length)]; this.last = i; const long = this.mix(this.L.up) / this.pace * (kind === "good" ? 1.05 : near < 0 ? 1 : .95); this.holes[i] = { id: ++this.n, kind, t: 0, long, small: near >= 0 }; this.say("up", { i, kind }); }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.t >= LONG) { this.t = LONG; this.over = true; this.say("over"); return; }
    this.next -= dt; if (this.next <= 0 && this.t < LONG - .9) { const r = this.rnd(); this.pop(this.n < 2 ? "bad" : r < .24 ? "good" : r < .44 && this.t > 6 ? "twin" : "bad"); this.next = this.mix(this.L.gap) / this.pace * (.8 + this.rnd() * .4); }
    for (const q of this.soon.splice(0)) { q.t -= dt; if (q.t <= 0) this.pop("bad", q.near); else this.soon.push(q); }
    this.holes.forEach((h, i) => { if (!h) return; h.t += dt; if (h.t < h.long) return; this.holes[i] = null; if (h.kind === "good") return this.say("bye", { i }); this.missed++; this.row = 0; this.rep = Math.max(0, this.rep - this.L.miss); const more = this.rnd() < this.L.more && this.t < LONG - 3; if (more) this.soon.push({ t: .25, near: i }, { t: .5, near: i }); this.say("missed", { i, less: this.L.miss, more }); });
  }
  /** The mallet comes down on a hole. */
  hit(i) {
    if (this.over || !(i >= 0 && i < HOLES)) return null; const h = this.holes[i]; if (!h) { this.row = 0; this.say("thud", { i }); return null; } this.holes[i] = null;
    if (h.kind === "good") { this.oops++; this.row = 0; this.rep = Math.max(0, this.rep - 8); this.say("oops", { i, less: 8 }); return h; }
    this.hits++; this.row++; this.best = Math.max(this.best, this.row); const was = this.rep; this.rep = Math.min(100, this.rep + 2); if (h.kind === "twin") this.soon.push({ t: .12, near: i }, { t: .3, near: i }); this.say("hit", { i, more: this.rep - was, twin: h.kind === "twin", row: this.row }); return h;
  }
}
