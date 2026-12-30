// The rules of Catch His Eye, with no pictures in them, so they can be played thousands of times in a test.
// He stands at the back of the room. You stand at the front, looking at him over everyone's heads. x is left and right, z is near and far.
export const LEVELS = { easy: { eager: .3, block: .2, rude: .1, pull: .55 }, normal: { eager: .42, block: .32, rude: .14, pull: .85 }, hard: { eager: .75, block: .6, rude: .34, pull: 1.2 } };
export const LONG = 30, HALF = .2, WIDE = .44, LAST = 5, PUSH = .3, YOU_Z = 3, EDGE = 1.55, BEAT = .62;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), away = (a, b) => Math.abs(a - b);
export function random(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class Crowd {
  constructor(names, { seed = 1, level = "normal" } = {}) {
    this.r = random(seed); for (let i = 0; i < 5; i++) this.r(); this.k = LEVELS[level]; this.t = 0; this.over = false; this.said = [];
    this.you = { x: 0, want: 0, v: 0, score: 0, stun: 0, reach: 0, near: 0, clear: true, seen: 0, blocker: -1, hold: 0, charge: 0, combo: 0 };
    this.boss = { x: 0, z: -1.5, tx: 0, yaw: 0, look: 0, left: 3.4, turning: 0, sure: 0, looks: 0 };
    const rows = [[-1.15, -.55], [1.15, -.5], [-.75, .2], [.8, .25], [-1.5, .82], [1.45, .88], [.2, .9]];
    this.guests = names.map((name, i) => ({ name, i, x: rows[i][0], z: rows[i][1], hz: rows[i][1], hx: rows[i][0], vx: 0, vz: 0, to: rows[i][0], think: 1.5 + i * .35, score: 0, fall: 0, push: 0, angry: 0, wave: 0, rest: 2 + this.r() * 3, seen: 0, clear: true }));
  }
  say(what, more) { this.said.push({ what, ...more }); }
  yawTo(x, z) { return Math.atan2(x - this.boss.x, z - this.boss.z); }
  /** Who, if anyone, stands between him and that spot. */
  between(x, z, me = -1) {
    const b = this.boss, dx = x - b.x, dz = z - b.z, L = dx * dx + dz * dz; let best = -1, near = 9;
    for (const g of this.guests) { if (g.i === me) continue; const k = ((g.x - b.x) * dx + (g.z - b.z) * dz) / L; if (k < .12 || k > .94) continue; const d = Math.hypot(b.x + dx * k - g.x, b.z + dz * k - g.z); if (d < .33 && d < near) { near = d; best = g.i; } }
    return best;
  }
  glance() {
    const b = this.boss, r = this.r, end = LONG - this.t; b.looks++; b.sure = 0;
    const others = this.guests.filter((g) => !g.fall), g = others[Math.floor(r() * others.length)] ?? this.guests[0];
    // Every other look lands somewhere you can get to. The last one is always near you.
    let yaw; if (end < LAST + .5) yaw = this.yawTo(clamp(this.you.x + (r() < .5 ? -1 : 1) * (.7 + r() * .5), -EDGE, EDGE), YOU_Z); else if (b.looks % 2) yaw = this.yawTo((r() * 2 - 1) * EDGE, YOU_Z); else yaw = this.yawTo(g.x, g.z);
    if (away(yaw, b.look) < .16) yaw += yaw > 0 ? -.34 : .34; b.look = clamp(yaw, -.85, .85); b.left = end < LAST + .5 ? 9 : 3 + r() * 2; b.tx = clamp(b.x + (r() * 2 - 1) * 1.1, -.75, .75); this.say("glance");
  }
  shove(i, dir = 0) {
    const y = this.you, g = this.guests[i]; if (!g || y.stun > 0 || y.reach > 0 || this.over) return false;
    dir ||= g.x >= y.x + (this.boss.x - y.x) * .4 ? 1 : -1; if (g.x > 1.5) dir = -1; if (g.x < -1.5) dir = 1; y.reach = .42;
    const rude = y.seen > 0 && y.clear; this.topple(g, dir * .9, 1.4); g.push = PUSH; g.shoved = dir * 3.5; g.angry = 0; if (rude) { y.score = Math.max(0, y.score - .7); this.say("rude", { i }); } this.say("shove", { i, dir }); return true;
  }
  topple(g, v, long) { g.vx = v; g.push = 0; g.vz += (this.r() - .5) * .8; g.fall = long; g.wave = 0; g.angry = 0; }
  get best() { return this.guests.reduce((a, g) => (g.score > a.score ? g : a)); }
  get winning() { return this.you.score > this.best.score; }
  step(dt) {
    if (this.over) return; const { you: y, boss: b, guests: G, k, r } = this; this.t += dt; const late = this.t > LONG - LAST ? 2 : 1;
    for (const n of ["stun", "reach"]) y[n] = Math.max(0, y[n] - dt);
    if (y.stun <= 0) { y.want = clamp(y.want, -EDGE, EDGE); const a = clamp((y.want - y.x) * 14, -3.6, 3.6); y.v += (a - y.v) * Math.min(1, dt * 16); } else y.v *= 1 - Math.min(1, dt * 4); y.x = clamp(y.x + y.v * dt, -EDGE, EDGE);
    // him
    b.left -= dt; if (b.left <= 0) this.glance(); b.x += clamp((b.tx - b.x) * 1.4, -.45, .45) * dt; const turn = b.look - b.yaw; b.yaw += clamp(turn * 7, -2.2, 2.2) * dt; b.turning = Math.abs(turn); b.sure = b.turning < .1 ? b.sure + dt : 0;
    // everyone else
    for (const g of G) {
      g.rest -= dt; g.wave = Math.max(0, g.wave - dt); g.think -= dt;
      if (g.fall > 0) { g.fall -= dt; if (g.push > 0) { g.push -= dt; g.vx += (g.shoved - g.vx) * Math.min(1, dt * 9); } else g.vx *= 1 - Math.min(1, dt * 2.6); g.vz *= 1 - Math.min(1, dt * 3); if (g.fall <= 0) g.think = .4 + r() * .5; }
      else if (g.angry > 0) { g.angry -= dt; g.vx *= 1 - Math.min(1, dt * 6); if (g.angry <= 0) { const d = g.x < y.x ? 1 : -1; y.v = d * 4.6; y.x = clamp(y.x + d * .15, -EDGE, EDGE); y.want = clamp(y.x + d * .95, -EDGE, EDGE); y.stun = .45; this.say("bumped", { i: g.i, dir: d }); g.think = 1; } }
      else {
        if (g.think <= 0) { g.think = .7 + r() * 1.3; const p = r(), line = (z) => b.x + Math.tan(b.look) * (z - b.z);
          if (p < k.eager) g.to = line(g.z) + (r() - .5) * .5; else if (p < k.eager + k.block * (1 - k.eager)) g.to = b.x + (y.x - b.x) * (g.z - b.z) / (YOU_Z - b.z) + (r() - .5) * .2; else g.to = g.hx + (r() - .5) * .7; g.to = clamp(g.to, -1.7, 1.7);
          if (g.hz > .1 && this.t > 7 && this.t < LONG - 2 && r() < k.rude * .55 && !G.some((o) => o.angry > 0) && away(g.x, y.x) < 1.1) { g.angry = 1.15; this.say("cross", { i: g.i }); } }
        g.vx += (clamp((g.to - g.x) * 2.6, -.85, .85) - g.vx) * Math.min(1, dt * 5); g.vz += (clamp((g.hz - g.z) * 2, -.5, .5) - g.vz) * Math.min(1, dt * 5);
      }
      g.x += g.vx * dt; g.z += g.vz * dt; if (away(g.x, 0) > 1.95) { g.x = Math.sign(g.x) * 1.95; g.vx *= -.55; } g.z = clamp(g.z, -.75, 1.1);
    }
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = G[i], c = G[j], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || .01; if (d >= WIDE * 1.5) continue; const push = (WIDE * 1.5 - d) * .5, nx = dx / d, nz = dz / d; a.x -= nx * push; c.x += nx * push; a.z -= nz * push * .5; c.z += nz * push * .5;
      const hit = a.vx - c.vx; if (Math.abs(hit) > 1.7 && Math.sign(hit) === Math.sign(dx)) { const [from, to] = Math.abs(a.vx) > Math.abs(c.vx) ? [a, c] : [c, a]; if (from.fall > 0 && to.fall <= 0) { this.topple(to, from.vx * .78, 1.15); from.vx *= .25; this.say("domino", { i: to.i }); } } }
    // who he can see
    const view = (x, z, me) => { const off = away(this.yawTo(x, z), b.yaw); return off < HALF ? 1 - off / HALF : 0; };
    y.blocker = this.between(y.x, YOU_Z); y.clear = y.blocker < 0; const was = y.seen > 0 && y.wasClear; y.seen = b.sure > .05 ? view(y.x, YOU_Z) : 0; y.wasClear = y.clear; if (y.seen > 0 && y.clear) { y.score += dt * (.25 + .75 * y.seen) * late; if (!was) this.say("seen");
      // Held in his eyes: his heart fills, and every time it does he likes you more.
      y.hold += dt; y.charge += dt * (.55 + .65 * y.seen) / BEAT; if (y.charge >= 1) { y.charge = 0; y.combo = Math.min(4, y.combo + 1); const more = (.7 + .3 * y.combo) * late; y.score += more; this.say("spark", { combo: y.combo, more }); } }
    else { y.hold = 0; y.charge = Math.max(0, y.charge - dt * .9); if (y.charge <= 0) y.combo = 0; }
    for (const g of G) { g.seen = b.sure > .05 && g.fall <= 0 ? view(g.x, g.z) : 0; g.clear = g.seen > 0 && this.between(g.x, g.z, g.i) < 0; if (!g.clear) continue; g.score += dt * (.25 + .75 * g.seen) * k.pull * late * .75; if (g.rest <= 0 && g.seen > .35 && r() < dt * 1.6) { g.rest = 3 + r() * 2.5; g.wave = 1.2; g.score += 1.5 * g.seen * k.pull * late; this.say("rival", { i: g.i }); } }
    if (this.t >= LONG) { this.over = true; this.say("over"); }
  }
}
