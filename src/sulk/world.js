// The rules, with no drawing in them. One page (the "host") runs this and tells the others what it says.
// If that page leaves, the next one carries on from the last thing it heard.
import { TEAM } from "./team.js";

export const SIDE = 3, TOP = 13, FLOOR = 0.6, CEIL = 5.6, PLACES = 5, NEAR = 1.75;
const REACH = 10.8; // how high the Finiboos bother to aim, so clouds get to come down a little
export const NOW = 3.2, WISH = 1.7; // seconds: when to press, and how long the wish takes to land
const PLAY_TIME = 52, BOSS_TIME = 25, START = 0.34;
export const SINK = 33; // seconds until the Big Sulk has sunk all the way down onto the team
/** Tuned with tools/fair.mjs, so one person and five have the same chance. Sunset and night are harder than day. */
const CREW = [1, 0.92, 0.86, 0.75, 0.68, 0.61], ROUND = [1, 0.94, 0.89], BOT = 0.5, LEVEL = Number(globalThis.process?.env?.LEVEL) || 0.62;
/** Where the sky ends for the Finiboos: lower and lower as the Big Sulk sinks. */
export const ceiling = (sulks) => { const s = sulks.find((k) => k.kind === 3); return s ? Math.max(2.2, Math.min(CEIL, s.y - 2.3)) : CEIL; };
export const KIND = [
  { hp: 5, size: 0.82, fall: 1.0, rain: 0, glow: 0.022 },   // a small one
  { hp: 12, size: 1.02, fall: 0.62, rain: 3.6, glow: 0.04 }, // rains straight down
  { hp: 20, size: 1.2, fall: 0.45, rain: 4.2, glow: 0.06 },// rains in a fan
  { hp: 340, size: 2.5, fall: 0, rain: 2.0, glow: 0 },      // the Big Sulk
];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const pace = (c) => 0.62 - TEAM[c].speed * 0.0034;             // seconds between throws
export const power = (c) => 0.7 + TEAM[c].strength * 0.009;
export const dryTime = (c) => 5.4 - TEAM[c].health * 0.025;
/** Three or more close together throw rainbows, worth double. */
export const huddled = (me, all) => !me.soggy && all.filter((o) => o !== me && !o.soggy && Math.hypot(o.x - me.x, o.y - me.y) < NEAR).length >= 2;

/** The drops one sulk lets go of, the same on every screen because they come from its number and its count. */
export function dropsOf(s) {
  if (s.kind === 1) return [{ x: s.x - 0.35, y: s.y - 0.5, vx: 0, vy: -3 }, { x: s.x + 0.35, y: s.y - 0.5, vx: 0, vy: -3 }];
  if (s.kind === 2) return [-1, 0, 1].map((k) => ({ x: s.x, y: s.y - 0.6, vx: k * 0.9, vy: -2.7 }));
  const gap = s.volley % 3, out = [];
  for (let k = -3; k <= 3; k++) if (Math.abs(k + 2 - gap * 2) > 0.5) out.push({ x: s.x + k * 0.3, y: s.y - 1.4, vx: k * 0.62, vy: -2.5 });
  return out;
}

export class World {
  constructor() { this.sulks = []; this.bots = []; this.sun = START; this.lost = 0; this.phase = "play"; this.clock = 0; this.round = 0; this.next = 1; this.wait = 0.4; this.ease = 1; this.crowd = 1; this.beat = null; this.beatIn = 13; this.beats = 1; this.heard = {}; this.cast = {}; this.rain = []; }

  /** Take over from another host. */
  static from(g) {
    const w = new World();
    Object.assign(w, { sun: g.m, phase: g.p, clock: g.t, round: g.r, next: g.n, lost: g.e, beat: readBeat(g), beats: (readBeat(g)?.id ?? Math.floor(g.t) + g.n * 7) + 1 });
    w.sulks = readSulks(g).map((s) => ({ ...s, age: 9, home: s.x }));
    w.bots = readBots(g).map((b) => ({ ...b, tx: b.x, ty: b.y, throwIn: 0, dry: 3, charge: 0 }));
    return w;
  }
  pack() {
    const r = (v) => Math.round(v * 100) / 100;
    return { q: this.beat ? [this.beat.id, r(this.beat.t), this.beat.n, this.beat.of] : null, m: r(this.sun), p: this.phase, t: r(this.clock), r: this.round, e: this.lost, n: this.next, s: this.sulks.map((s) => [s.id, s.kind, r(s.x), r(s.y), r(s.hp), s.volley]), b: this.bots.map((b) => [b.c, r(b.x), r(b.y), b.soggy ? 1 : 0, b.waves || 0, b.z || 0]) };
  }
  bot(c, x, y) { return { c, x, y, tx: x, ty: y, soggy: false, throwIn: Math.random(), dry: 0, waves: 0, z: 0, charge: rnd(0, 0.5), landing: 0 }; }

  /** people: [{ key, c, x, y, soggy, hits }]. Finiboos fill whatever places are left. */
  step(dt, people) {
    this.clock += dt;
    this.seats(people);
    const all = [...people, ...this.bots];
    this.crowd = 1 + 0.2 * Math.max(0, people.length - 1); // more people, more clouds
    if (this.phase === "play") this.spawn(dt);
    this.balance(dt, people);
    this.together(dt, people);
    for (const s of this.sulks) this.drift(s, dt);
    this.listen(people);
    // A star move dries everyone on the team.
    for (const p of people) { if (p.z > (this.cast[p.key] ?? p.z)) this.bots.forEach((b) => { b.soggy = false; }); this.cast[p.key] = p.z; }
    for (const b of this.bots) this.think(b, dt, people, all);
    this.settle();
  }

  /** Always possible to win, by one person or five, and quite possible to lose. How much each star counts depends on how many
      people are playing and which round it is. A team that is behind gets a little help, and more each time it loses. */
  balance(dt, people) {
    const boss = this.sulks.find((s) => s.kind === 3), late = this.phase === "boss" ? (boss ? boss.hp / KIND[3].hp : 1) - (1 - this.clock / BOSS_TIME) : this.clock / PLAY_TIME - (this.sun - START) / (1 - START);
    const want = clamp(Math.exp(late * 0.7), 0.85, 1.25) * LEVEL * CREW[Math.min(5, people.length)] * ROUND[this.round % 3] * (1 + 0.16 * Math.min(4, this.lost));
    this.ease += (want - this.ease) * Math.min(1, dt * 0.8);
    if (this.phase === "play" && !this.beat) this.sun -= dt * (0.0035 + Math.min(0.012, this.clock * 0.00011)); // the longer it rains, the darker it gets
    if ((this.phase === "play" && this.sun <= 0) || (this.phase === "boss" && this.clock > SINK && !this.beat)) { this.phase = "lost"; this.clock = 0; this.sun = 0; this.lost++; this.beat = null; this.rain = []; for (const b of this.bots) b.soggy = false; }
  }

  /** Every so often there's a countdown. Whoever presses on the last beat puts their star in; Finiboos always do. */
  together(dt, people) {
    if (!this.beat) {
      if ((this.phase === "play" || this.phase === "boss") && (this.beatIn -= dt) < 0 && (this.phase === "boss" || (this.sulks.length > 2 && this.sun < 0.93))) this.beat = { id: this.beats++, t: 0, n: 0, of: 0 };
      return;
    }
    const b = this.beat; b.t += dt;
    if (!b.n && b.t > NOW + 0.75) { b.n = this.bots.length + people.filter((p) => p.beat === b.id).length; b.of = this.bots.length + people.length; b.n = Math.max(b.n, 1); this.bots.forEach((o) => { o.soggy = false; }); }
    if (b.n && !b.done && b.t > NOW + 0.75 + WISH) { b.done = true; const all = b.n >= b.of, f = b.n / b.of; for (const s of this.sulks) s.hp -= s.kind === 3 ? KIND[3].hp * (all ? 0.24 : 0.13 * f) : all ? 99 : 11 * f; this.rain = []; }
    if (b.t > NOW + 0.75 + WISH + 1.2) { this.beat = null; this.beatIn = this.phase === "boss" ? 9 : 20; }
  }

  seats(people) {
    const taken = new Set(people.map((p) => p.c));
    this.bots = this.bots.filter((b) => !taken.has(b.c));
    while (this.bots.length > Math.max(0, PLACES - people.length)) this.bots.pop();
    while (this.bots.length < PLACES - people.length) {
      const free = TEAM.map((_, c) => c).filter((c) => !taken.has(c) && !this.bots.some((b) => b.c === c));
      this.bots.push(this.bot(free[0], rnd(-2.4, 2.4), rnd(1.2, 3)));
    }
  }

  add(kind, x) { this.sulks.push({ id: this.next++, kind, x, home: x, y: kind === 3 ? TOP + 2.5 : TOP + 1, hp: KIND[kind].hp, volley: 0, rainIn: rnd(0.6, 1.6), age: 0 }); }
  spawn(dt) {
    this.wait -= dt;
    if (this.sun >= 1) { this.phase = "boss"; this.clock = 0; this.beat = null; this.beatIn = 7; this.add(3, 0); return; }
    if (this.wait > 0 || this.sulks.length >= 10) return;
    const roll = Math.random(), hard = this.sun;
    // Come down well away from the last one, so they don't pile up.
    let x; do x = rnd(-SIDE + 0.5, SIDE - 0.5); while (Math.abs(x - (this.lastX ?? 9)) < 1.6);
    this.lastX = x;
    this.add(roll < 0.22 * (0.4 + hard) ? 2 : roll < 0.45 ? 1 : 0, x);
    this.wait = rnd(0.45, 0.95) / Math.sqrt(this.crowd);
  }

  drift(s, dt) {
    const k = KIND[s.kind];
    s.age += dt;
    if (this.phase === "lost") { s.y += dt * (2 + this.clock * 3); s.gone = s.y > TOP + 4; return; } // off they float, still sulking
    // When the Big Sulk comes, all the others pile into him.
    if (this.phase === "boss" && s.kind < 3) { s.y += dt * 9; s.x += (0 - s.x) * dt * 3; s.home = s.x; if (s.y > 11) s.gone = true; return; }
    if (s.kind === 3) { s.y += (9.7 - 4.7 * Math.pow(Math.min(1, this.clock / SINK), 1.5) - s.y) * dt * 0.9; s.x = Math.sin(s.age * 0.45) * 1.1; }
    else { s.y -= k.fall * dt * (s.y > TOP - 1.5 ? 2.2 : 1); s.x = clamp(s.home + Math.sin(s.age * 0.9 + s.id) * 0.6, -SIDE, SIDE); }
    if (k.rain && !this.beat && s.y < TOP - 1 && s.y > 4.5 && (s.rainIn -= dt) < 0) { s.rainIn = k.rain * clamp(this.ease, 0.85, 1.9) * (s.kind === 3 && s.hp < k.hp / 2 ? 0.7 : 1) * rnd(0.85, 1.15); s.volley++; this.rain.push(...dropsOf(s)); }
  }

  /** Each person says how much they've cheered each sulk so far. Only what is new counts, so nothing is lost or counted twice. */
  listen(people) {
    for (const p of people) for (const s of this.sulks) {
      const said = Number(p.hits?.[s.id]) || 0, key = `${p.key} ${s.id}`, before = this.heard[key] ?? 0;
      if (said > before) { s.hp -= Math.min(said - before, 40) * this.ease; this.heard[key] = said; }
    }
    if (Object.keys(this.heard).length > 400) this.heard = {};
  }

  think(b, dt, people, all) {
    if (b.soggy) {
      b.dry -= dt;
      if (all.some((o) => o !== b && !o.soggy && Math.hypot(o.x - b.x, o.y - b.y) < 1)) b.dry -= dt * 5;
      if (b.dry < 0) b.soggy = false;
      return;
    }
    const at = this.bots.indexOf(b), wet = all.find((o) => o.soggy && o !== b), friend = people[0];
    if (this.phase === "party" || this.phase === "lost") { b.tx = -2.4 + (all.indexOf(b) / (all.length - 1 || 1)) * 4.8; b.ty = 3; }
    else if (wet && at === 0) { b.tx = wet.x + 0.6; b.ty = wet.y; }
    else if (this.phase === "boss") { const f = friend && !friend.soggy ? friend : { x: Math.sin(this.clock * 0.3), y: 2 }, m = { x: clamp(f.x, -1.7, 1.7), y: clamp(f.y, 1.7, 4) }; b.tx = m.x + [-1.35, 1.35, -0.75, 0.75, 0][at]; b.ty = m.y + [0.3, 0.3, -1.3, -1.3, 1.5][at]; }
    else {
      // Each looks after its own strip of sky, and goes for the lowest sulk in it.
      const n = this.bots.length, strip = -SIDE + ((at + 0.5) / n) * SIDE * 2;
      const s = this.sulks.filter((k) => k.y < REACH && Math.abs(k.x - strip) < SIDE / n + 0.4).sort((p, q) => p.y - q.y)[0];
      b.tx = s ? s.x : strip + Math.sin(this.clock * 0.7 + at * 2) * 0.5; b.ty = 1.2 + ((at * 7) % 4) * 0.8 + Math.sin(this.clock * 0.5 + at) * 0.3;
    }
    for (const d of this.rain) if (d.y > b.y - 0.2 && d.y < b.y + 2.2 && Math.abs(d.x + d.vx * 0.4 - b.x) < 0.65) b.tx = b.x + (d.x > b.x ? -1 : 1) * 1.1;
    for (const o of all) if (o !== b && this.phase === "play" && Math.abs(o.x - b.x) < 1.1 && Math.abs(o.y - b.y) < 1.7) b.tx = b.x + (o.x > b.x ? -0.8 : 0.8);
    const go = 2.5 * dt;
    b.x = clamp(b.x + clamp(b.tx - b.x, -go, go), -SIDE, SIDE);
    b.y = clamp(b.y + clamp(b.ty - b.y, -go, go), FLOOR, ceiling(this.sulks));
    // Finiboos save up starlight too, and use it when there's something to use it on.
    b.charge += dt / 34;
    const near = () => this.sulks.filter((k) => k.y < REACH && Math.abs(k.x - b.x) < 1.5 + KIND[k.kind].size * 0.5);
    if (b.charge >= 1 && (this.phase === "play" || this.phase === "boss") && near().length) { b.charge = 0; b.z = (b.z || 0) + 1; b.landing = 0.7; all.forEach((o) => { if (this.bots.includes(o)) o.soggy = false; }); }
    if (b.landing > 0 && (b.landing -= dt) <= 0) for (const k of near()) k.hp -= 11 * this.ease;
    if ((b.throwIn -= dt) < 0) {
      b.throwIn = pace(b.c);
      const s = this.sulks.filter((k) => k.y < REACH && Math.abs(k.x - b.x) < KIND[k.kind].size + 0.25).sort((p, q) => p.y - q.y)[0];
      // Finiboos are a little less good at this than you are, so you always make a difference.
      if (s && (this.phase === "play" || this.phase === "boss")) s.hp -= power(b.c) * (huddled(b, all) ? 2 : 1) * BOT * this.ease;
    }
  }

  /** Rain falls the same everywhere; each page decides for its own player. Here it only matters to the Finiboos. */
  settle() {
    for (const s of this.sulks) if (this.phase === "lost") continue; else if (s.hp <= 0 && s.y > -1) {
      if (s.kind === 3) { this.phase = "party"; this.clock = 0; this.lost = 0; this.rain = []; if (this.beat && !this.beat.n) this.beat = null; }
      else if (this.phase === "play") this.sun = Math.min(1, this.sun + KIND[s.kind].glow / this.crowd);
      s.gone = true;
    } else if (s.y < -1) { s.gone = true; if (this.phase === "play") this.sun = Math.max(0, this.sun - [0.035, 0.055, 0.08][s.kind]); }
    this.sulks = this.sulks.filter((s) => !s.gone && !(this.phase === "party"));
    if (this.phase === "boss" && !this.sulks.some((s) => s.kind === 3)) this.add(3, 0);
    if ((this.phase === "party" && this.clock > 9) || (this.phase === "lost" && this.clock > 6)) { if (this.phase === "party") this.round++; else this.sulks = []; this.phase = "play"; this.clock = 0; this.ease = 1; this.beat = null; this.beatIn = 14; this.sun = START; this.wait = 1; }
  }
  wetBots(dt) {
    for (const d of this.rain) { d.x += d.vx * dt; d.y += d.vy * dt; }
    for (const b of this.bots) if (!b.soggy) { const d = this.rain.find((k) => Math.hypot(k.x - b.x, k.y - b.y - 0.5) < 0.33); if (d) { b.soggy = true; b.dry = dryTime(b.c); d.y = -9; } }
    this.rain = this.rain.filter((d) => d.y > -0.5);
  }
}

// What arrives from another page is checked before it's used.
const num = (v, a, b) => clamp(Number(v) || 0, a, b), list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []).filter(Array.isArray);
export const readSulks = (g) => list(g.s, 12).map((s) => ({ id: num(s[0], 0, 1e9) | 0, kind: num(s[1], 0, 3) | 0, x: num(s[2], -5, 5), y: num(s[3], -3, 18), hp: num(s[4], -50, 400), volley: num(s[5], 0, 1e6) | 0, rainIn: 1 }));
export const readBots = (g) => list(g.b, 5).map((b) => ({ c: num(b[0], 0, TEAM.length - 1) | 0, x: num(b[1], -SIDE, SIDE), y: num(b[2], 0, CEIL), soggy: !!b[3], waves: num(b[4], 0, 1e6), z: num(b[5], 0, 1e6) }));
export const readBeat = (g) => (Array.isArray(g.q) ? { id: num(g.q[0], 0, 1e9) | 0, t: num(g.q[1], 0, 20), n: num(g.q[2], 0, 9) | 0, of: num(g.q[3], 0, 9) | 0 } : null);
export const readWorld = (g) => (g && typeof g === "object" ? { m: num(g.m, 0, 1), p: ["play", "boss", "party", "lost"].includes(g.p) ? g.p : "play", t: num(g.t, 0, 1e6), r: num(g.r, 0, 1e6) | 0, e: num(g.e, 0, 99) | 0, n: num(g.n, 1, 1e9) | 0, s: g.s, b: g.b, q: g.q } : null);
export const readPerson = (p) => ({ c: num(p.c, 0, TEAM.length - 1) | 0, x: num(p.x, -SIDE, SIDE), y: num(p.y, 0, CEIL), soggy: !!p.s, waves: num(p.w, 0, 1e6), beat: num(p.b, 0, 1e9), z: num(p.z, 0, 1e6), hits: p.h && typeof p.h === "object" ? p.h : {} });
