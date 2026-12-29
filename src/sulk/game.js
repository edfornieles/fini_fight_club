// The Big Sulk. Finiboos throw stars at grumpy clouds until they cheer up. A team is always playing; you drop in and dip out.
import * as THREE from "three";
import { loadFiniboo } from "./finiboo.js";
import { TEAM, MOVES, YOURS, host as page } from "./team.js";
import { SINK, PLACES, ceiling, World, KIND, SIDE, TOP, FLOOR, CEIL, pace, power, dryTime, huddled, dropsOf, NOW, WISH, readBeat, readWorld, readSulks, readBots, readPerson } from "./world.js";
import { mood, light, moveScenery, makeLens, strike } from "./scenery.js";
import { Sulk, makePerch } from "./clouds.js";
import { Flock, Stars, RAINBOW, hue, glintMap, heartMap, dropMap, softMap, ringMap, petalMap, streakMap, wispMap, tag } from "./sparkle.js";
import { toggle, music, sfx } from "./sound.js";
import * as live from "./live.js";

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
const canvas = document.querySelector("canvas"), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }), lens = makeLens(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 90), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const bounce = new THREE.HemisphereLight("#ffffff", "#cdbcff", 2), lamp = new THREE.DirectionalLight("#fff1d6", 1.6), edge = new THREE.DirectionalLight("#ffffff", 1.4);
lamp.position.set(-4, 9, 10); edge.position.set(3, 6, -8); scene.add(bounce, lamp, edge);

const stars = new Stars(scene), auras = new Flock(scene, softMap(), 170, { add: true, order: -2 }), glints = new Flock(scene, glintMap(), 320, { add: true }), rings = new Flock(scene, ringMap(), 24, { add: true, order: 4 });
const motes = new Flock(scene, glintMap(), 90, { add: true, order: 6 }), hearts = new Flock(scene, heartMap(), 60), rain = new Flock(scene, dropMap(), 90), petals = new Flock(scene, petalMap(), 40, { order: -1 }), streaks = new Flock(scene, streakMap(), 260, { add: true, order: -70 }), halos = new Flock(scene, softMap(), 90, { add: true, order: 3 }), tails = new Flock(scene, streakMap(), 90, { add: true, order: 4 }), wisps = new Flock(scene, wispMap(), 90, { order: -6 });

// ---- State ----
let world = new World(), host = true, last = null, heardAt = 0, now = 0, lastBeat = "";
world.sun = 0.4; mood.sun = 0.4;
// Already under way when you arrive.
[[0, -2, 8], [1, 0.4, 10], [0, 2.2, 9], [2, -1, 12]].forEach(([k, x, y]) => { world.add(k, x); world.sulks.at(-1).y = y; });
const me = { in: false, c: 0, x: 0, y: 2, soggy: false, dry: 0, waves: 0, hits: {}, cheered: 0, since: 0, throwIn: 0, safe: 0, z: 0, light: 0, beat: 0 };
const team = new Map(); // key -> what's drawn
const sulks = new Map();
let shake = 0, sayUntil = 0, tipped = { huddle: false, dry: false, move: false }, wasPhase = "play", bossHp = 1;
$("sound").onclick = () => { const on = toggle(); $("sound").textContent = on ? "Mute" : "Sound"; $("sound").setAttribute("aria-pressed", on); };

function say(big, small = "", secs = 2, kind = "") {
  const el = $("say"); el.className = kind; el.textContent = big;
  if (small) { const s = document.createElement("small"); s.textContent = small; el.append(s); }
  void el.offsetWidth; el.classList.add("on"); sayUntil = now + secs;
}

// ---- The size of things ----
let covered = 0, sharp = 1.75;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(w, h, false); lens.size(canvas.width, canvas.height);
  covered = $("sheet").hidden ? 0 : $("sheet").offsetHeight;
  const free = (h - covered) / h, high = Math.max(covered ? 11.5 / free : 14.2, (SIDE * 2 + 1.4) / (w / h));
  camera.aspect = w / h;
  camera.position.set(0, covered ? 5.6 : high / 2 - 1.1, high / 2 / Math.tan((camera.fov * Math.PI) / 360));
  camera.clearViewOffset();
  if (covered) camera.setViewOffset(w, h, 0, covered / 2, w, h);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

// ---- Drawing the team ----
class Member {
  constructor(key, c, x, y, from) {
    this.key = key; this.c = c; this.x = this.tx = x; this.ty = y; this.y = y + from; this.soggy = false; this.waves = null; this.throwIn = 0; this.move = ""; this.busy = 0; this.leaving = 0; this.huddle = false; this.wetness = 0;
    this.g = new THREE.Group(); const used = [...team.values()].map((m) => m.place); this.place = [0, 1, 2, 3, 4, 5, 6, 7].find((n) => !used.includes(n)) ?? 7; this.perch = makePerch(this.place); this.perch.position.y = -0.1; this.g.add(this.perch); scene.add(this.g);
    loadFiniboo(TEAM[c].id, this.place).then((f) => { if (this.dead) return; this.f = f; f.body.scale.setScalar(0.92); this.g.add(f.body); }).catch(() => {});
  }
  label(text, color) { if (this.text === text) return; this.text = text; if (this.tagged) this.g.remove(this.tagged); this.tagged = text ? tag(text, color) : null; if (text) { this.tagged.position.set(0, 2.05, 0.5); this.g.add(this.tagged); } }
  act(move, opts) { if (this.move === move || !this.f) return; this.move = move; this.f.play(move, opts); }
  wave() { this.busy = 2.6; for (let i = 0; i < 5; i++) hearts.put({ x: this.x + (Math.random() - 0.5) * 0.8, y: this.y + 1.5, vx: (Math.random() - 0.5) * 0.9, vy: 1.2 + Math.random(), size: 0.36, life: 1.5, fade: true, r: 1, g: 0.36, b: 0.54 }); sfx.wave(); }
  update(dt) {
    if (this.leaving) { this.leaving += dt; this.y += dt * (1 + this.leaving * 7); this.x += dt * Math.sign(this.x || 1) * this.leaving * 1.5; if (this.leaving > 1.9) { scene.remove(this.g); this.perch.free(); this.dead = true; return false; } }
    else { const k = Math.min(1, dt * (this.key === "me" ? 30 : 10)); const dx = this.tx - this.x; this.x += dx * k; this.y += (this.ty - this.y) * Math.min(1, dt * (this.y - this.ty > 1.5 ? 4 : this.key === "me" ? 30 : 10)); this.lean = (this.lean ?? 0) + (clamp(dx * 0.35, -0.35, 0.35) - (this.lean ?? 0)) * Math.min(1, dt * 8); }
    this.busy = Math.max(0, this.busy - dt);
    this.g.position.set(this.x, this.y + Math.sin(now * 2.2 + this.c) * 0.05, 0);
    this.g.rotation.z = -(this.lean ?? 0) * 0.5;
    this.wetness += ((this.soggy ? 1 : 0) - this.wetness) * Math.min(1, dt * 6);
    this.perch.set("joy", 1 - this.wetness); this.cast = Math.max(0, (this.cast ?? 0) - dt); this.perch.set("hit", Math.min(0.8, this.cast)); this.perch.set("time", now + this.c * 5); this.perch.set("flash", mood.flash);
    if (!this.f) return true;
    this.f.body.rotation.y = (this.lean ?? 0) * 1.4;
    this.f.face(this.soggy ? { eyes: "sad", mouth: "wavy" } : world.phase === "party" ? { eyes: "happy", mouth: "grin" } : this.huddle ? { eyes: "stars", mouth: "open" } : {});
    if (this.soggy) this.act("cry"); else if (this.leaving || this.busy) this.act("hello", { speed: 1.5 }); else if (world.phase === "lost") this.act("mope"); else if (world.phase === "party") this.act("dance"); else this.act("throw", { speed: 2.2 });
    this.f.update(dt);
    return true;
  }
}
/** Match what's drawn to who is playing. A place that changes hands is waved out and flown into. */
function drawTeam(list) {
  const seen = new Set();
  for (const p of list) {
    seen.add(p.key);
    let m = team.get(p.key);
    if (!m || m.c !== p.c) {
      // The same Finiboo changing from a person to a Finiboo, or back, just carries on.
      const same = [...team.entries()].find(([k, o]) => o.c === p.c && !o.leaving && !list.some((q) => q.key === k && q.c === o.c));
      if (m) { m.leaving = 0.01; team.set(`${p.key} gone ${now}`, m); }
      if (same) { m = same[1]; team.delete(same[0]); m.key = p.key; } else m = new Member(p.key, p.c, p.x, p.y, now < 0.5 ? 0 : 11);
      team.set(p.key, m);
      m.waves = p.waves; m.z = p.z;
    }
    m.tx = p.x; m.ty = p.y; m.soggy = p.soggy; m.huddle = huddled(p, list);
    if (m.waves !== p.waves) { m.waves = p.waves; m.wave(); }
    if (m.z === undefined) m.z = p.z; else if (m.z !== p.z) { m.z = p.z; cast(m, p); }
    m.label(p.key === "me" ? "You" : p.key.startsWith("b") ? "" : "Player", p.key === "me" ? "#ffd34e" : "#8fe3ff");
  }
  for (const [k, m] of team) if (!seen.has(k) && !m.leaving) { m.leaving = 0.01; m.label(""); }
}

// ---- Stars in the air ----
function throwFrom(p, m, dt) {
  if (p.soggy || world.phase === "party" || m.leaving || Math.abs(m.y - m.ty) > 2) return;
  if ((m.throwIn -= dt) > 0) return;
  m.throwIn = pace(p.c);
  const t = TEAM[p.c], big = Math.random() < t.luck * 0.003, mine = p.key === "me";
  stars.put({ x: m.x + rnd(-0.07, 0.07), y: m.y + 1.6, vy: 10.5, size: big ? 0.92 : 0.54, life: 1.6, mine, tint: t.tint, power: power(p.c) * (big ? 2.2 : 1) * (m.huddle ? 2 : 1), rainbow: m.huddle, steer: lean });
}
/** Stars bend a little towards a cloud that's nearly in front of them. */
function lean(o, dt) { let best = null, far = 1.5; for (const s of sulks.values()) { const d = Math.abs(s.x - o.x) - KIND[s.kind].size * 0.6; if (!s.out && s.y > o.y && s.y < TOP && d < far) { far = d; best = s; } } if (best && far > 0) o.vx += (Math.sign(best.x - o.x) * 3.2 - o.vx) * Math.min(1, dt * 5); else o.vx *= 1 - Math.min(1, dt * 5); }
const nearest = (o) => [...sulks.values()].filter((s) => !s.out && s.y < TOP).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y));
function cheer(id, s, amount, mine) {
  s.jolt = 1;
  if (!mine) return;
  me.hits[id] = Math.round(((me.hits[id] || 0) + amount) * 100) / 100; s.hp -= amount; me.light = Math.min(1, me.light + amount * 0.004); sfx.hit();
}
function landed(o) {
  const [r, g, b] = o.rainbow ? hue(o.age * 1.6 + o.x) : o.tint;
  if (Math.random() < (o.huge ? 1 : 0.3)) glints.put({ x: o.x + rnd(-0.15, 0.15) * (o.huge ? 7 : 1), y: o.y - 0.2, vy: -0.5, size: rnd(0.18, 0.34) * (o.huge ? 2 : 1), life: 0.55, fade: true, twinkle: true, r, g, b, glow: 1.4 });
  for (const [id, s] of sulks) {
    if (s.out || o.y > TOP + 0.6) continue;
    const z = KIND[s.kind].size, wide = o.huge ? 1.3 : 0;
    if (Math.abs(o.x - s.x) < z * 1.12 + wide && Math.abs(o.y - s.y) < z * 0.75 + wide * 0.5) {
      if (o.huge) { if (o.done.has(id)) continue; o.done.add(id); shake = Math.max(shake, 0.3); }
      cheer(id, s, o.huge ? (s.kind === 3 ? 38 : 15) : o.power, o.mine);
      for (let i = 0; i < (o.huge ? 16 : 4); i++) { const a = rnd(0, 6.3), v = rnd(1.5, 4.5); glints.put({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(0.2, 0.42), life: 0.4, fade: true, r, g, b, glow: 1.6 }); }
      if (!o.huge) return true;
    }
  }
  return o.y > TOP + (o.huge ? 4 : 1.5) || Math.abs(o.x) > 14;
}
function burst(s) {
  const boss = s.kind === 3, z = KIND[s.kind].size;
  for (let i = 0; i < (boss ? 130 : 20); i++) { const a = rnd(0, 6.3), v = rnd(1.5, boss ? 9 : 5), [r, g, b] = RAINBOW[i % 6]; glints.put({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, fall: 4, spin: 3, size: rnd(0.3, 0.6), life: rnd(0.8, 1.8), fade: true, twinkle: true, r, g, b, glow: 1.5 }); }
  for (let i = 0; i < 4; i++) hearts.put({ x: s.x + rnd(-0.5, 0.5), y: s.y, vy: rnd(1.5, 2.5), size: 0.34, life: 1.2, fade: true, r: 1, g: 0.35, b: 0.55 });
  rings.put({ x: s.x, y: s.y, size: z, grow: z * 6, life: 0.6, fade: true, r: 1, g: 0.8, b: 0.45, a: 0.35 }); auras.put({ x: s.x, y: s.y, size: z * 5, life: 0.5, fade: true, r: 1, g: 0.72, b: 0.35, a: 0.3 });
  for (let i = 0; i < (boss ? 26 : 6); i++) { const a = rnd(0, 6.3), v = rnd(0.3, 1.2) * z; wisps.put({ x: s.x + Math.cos(a) * z * 0.6, y: s.y + Math.sin(a) * z * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 + 0.6, spin: rnd(-0.4, 0.4), turn: rnd(0, 6), size: z * rnd(0.8, 1.5), grow: 1.1, life: rnd(1.4, 2.6), fade: true, r: 1, g: 0.93, b: 0.9, a: 0.6 }); }
  // What's left of the sulk is starlight, and it flies to you.
  if (me.in) for (let i = 0; i < (boss ? 24 : 4 + s.kind * 2); i++) { const a = rnd(0, 6.3); motes.put({ x: s.x, y: s.y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, size: 0.42, life: 4, twinkle: true, r: 1, g: 0.86, b: 0.4, glow: 1.8 }); }
  if (boss) { shake = 1; sfx.sun(); } else sfx.cheer();
}

// ---- Star moves ----
const beams = [];
const BEAM = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
function cast(m, p) {
  const t = TEAM[p.c], mine = p.key === "me", [r, g, b] = t.tint, x = m.x, y = m.y + 1;
  m.cast = 1.2; m.busy = Math.max(m.busy, 0.01); shake = Math.max(shake, mine ? 0.35 : 0.12);
  rings.put({ x, y, size: 0.6, grow: 13, life: 0.8, fade: true, r, g, b, a: 0.5 }); rings.put({ x, y, size: 0.3, grow: 8, life: 0.9, fade: true, r: 1, g: 1, b: 1, a: 0.6 }); auras.put({ x, y, size: 6, life: 0.6, fade: true, r, g, b, a: 0.35 });
  if (t.move === "comet") stars.put({ x, y: y + 0.6, vy: 8.5, size: 2.7, life: 3, mine, tint: t.tint, huge: true, done: new Set() });
  if (t.move === "shower") for (let i = 0; i < 18; i++) { const a = Math.PI * (0.12 + (i / 17) * 0.76); stars.put({ x, y: y + 0.4, vx: Math.cos(a) * 9, vy: Math.sin(a) * 7, size: 0.6, life: 3, mine, tint: t.tint, power: 2.6, steer: (o, dt) => { const list = nearest(o), s = list[i % Math.min(3, list.length || 1)]; if (!s || o.age < 0.22) return; const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 7); o.vx += ((dx / d) * 13 - o.vx) * k; o.vy += ((dy / d) * 13 - o.vy) * k; } }); }
  if (t.move === "beam") {
    const mesh = new THREE.Mesh(BEAM, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(r, g, b) } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 u;uniform float t,k;uniform vec3 c;void main(){float x=abs(u.x-.5)*2.;float w=.55+.08*sin(u.y*30.-t*22.)+.05*sin(u.y*71.-t*41.);float core=smoothstep(w*.5,.0,x),body=smoothstep(w,.1,x);float s=.5+.5*sin(u.y*46.-t*34.+x*4.);gl_FragColor=vec4((c*body*(.6+.35*s)+vec3(1.,.97,.88)*core*1.3)*k*smoothstep(0.,.04,u.y),1.);}" }));
    mesh.renderOrder = 3; mesh.frustumCulled = false; scene.add(mesh); beams.push({ mesh, m, mine, tick: 0, age: 0, tint: t.tint });
  }
  if (me.in && me.soggy) { me.soggy = false; me.safe = 1.2; sfx.dry(); } // a star move dries the whole team
  if (mine) { say(`${MOVES[t.move][0]}!`, "", 1.1, "move"); sfx.special(); }
}
function runBeams(dt) {
  for (let i = beams.length - 1; i >= 0; i--) {
    const e = beams[i], u = e.mesh.material.uniforms; e.age += dt; u.t.value = e.age; u.k.value = Math.min(1, e.age * 6, (2.6 - e.age) * 4); e.mesh.position.set(e.m.x, e.m.y + 1.3, 0.8); e.mesh.scale.set(2.3, TOP + 3 - e.m.y, 1);
    if ((e.tick -= dt) < 0) { e.tick = 0.15; for (const [id, s] of sulks) if (!s.out && s.y > e.m.y && s.y < TOP + 0.6 && Math.abs(s.x - e.m.x) < 0.7 + KIND[s.kind].size * 0.8) { cheer(id, s, s.kind === 3 ? 2.4 : 2.2, e.mine); const [r, g, b] = e.tint; for (let k = 0; k < 3; k++) glints.put({ x: s.x + rnd(-0.6, 0.6), y: s.y - 0.4, vx: rnd(-3, 3), vy: rnd(-3, 1), size: 0.4, life: 0.4, fade: true, r, g, b, glow: 1.6 }); } }
    if (e.age > 2.6 || e.m.dead) { scene.remove(e.mesh); e.mesh.material.dispose(); beams.splice(i, 1); }
  }
}
function starMove() { if (!me.in || me.soggy || me.light < 1 || world.phase === "party") return; me.light = 0; me.z++; }

/** Fine rain with light in it, near and far, golden when the sun is through. Shreds of cloud drift off the sulks. */
let petalIn = 0, streakIn = 0;
function weather(dt) {
  const wide = 7.4 * Math.max(0.6, camera.aspect), night = world.round % 3 === 2 && mood.sun > 0.4, sunny = Math.min(1, mood.sun), wetSky = world.phase === "party" ? 0 : 1 - sunny * 0.75;
  if ((petalIn -= dt) < 0) { petalIn = 0.4 / Math.max(0.12, sunny); glints.put({ x: rnd(-wide, wide), y: rnd(0, 13), vx: rnd(-0.25, 0.25), vy: rnd(0.1, 0.4), size: rnd(0.12, 0.3), life: 3.5, fade: true, twinkle: true, r: 1, g: 0.92, b: night ? 0.5 : 0.75, glow: 1.2 }); if (world.phase === "party") petals.put({ x: rnd(-wide, wide), y: 13, vx: rnd(0.3, 0.9), vy: rnd(-1.2, -0.7), spin: rnd(-2, 2), turn: rnd(0, 6), size: rnd(0.13, 0.24), life: 14 }); }
  const g = 0.86 - sunny * 0.04, b = 1 - sunny * 0.45;
  for (streakIn += dt * 55 * wetSky; streakIn > 1; streakIn--) { const near = Math.random(), v = 7 + near * 9; streaks.put({ x: rnd(-wide, wide + 2), y: 14, vx: -v * 0.09, vy: -v, turn: -0.09, size: 0.35 + near * 0.35, long: 2 + near * 2.4, life: 16 / v, r: 0.72 + sunny * 0.28, g, b, a: 0.1 + near * 0.16 }); }
  for (const s of sulks.values()) {
    const z = KIND[s.kind].size; if (s.out) continue;
    if (s.kind && Math.random() < dt * (s.kind === 3 ? 34 : 13)) streaks.put({ x: s.x + rnd(-0.75, 0.75) * z, y: s.y - z * 0.45, vy: -rnd(5, 8), size: rnd(0.3, 0.5), long: rnd(2, 3.4), life: rnd(0.35, 0.7), fade: true, r: 0.7, g: 0.86, b: 1, a: 0.32 });
    if (Math.random() < dt * 1.6) { const side = Math.random() < 0.5 ? -1 : 1, j = s.joy; wisps.put({ x: s.x + side * z * rnd(0.7, 1.1), y: s.y + rnd(-0.3, 0.3) * z, vx: side * rnd(0.15, 0.4), vy: rnd(0.1, 0.4), size: z * rnd(0.5, 0.9), grow: 0.35, spin: rnd(-0.3, 0.3), turn: rnd(0, 6), life: rnd(1.5, 2.8), fade: true, r: 0.45 + j * 0.55, g: 0.5 + j * 0.43, b: 0.85 + j * 0.1, a: 0.4 }); }
  }
  halos.items.length = tails.items.length = 0;
  for (const o of rain.items) if (!o.dud) { halos.put({ x: o.x, y: o.y - 0.05, size: 0.95, r: 0.35, g: 0.7, b: 1, a: 0.34 }); tails.put({ x: o.x - o.vx * 0.13, y: o.y - o.vy * 0.13, size: 0.42, long: 2.3, turn: o.turn, r: 0.55, g: 0.82, b: 1, a: 0.5 }); }
  halos.update(0); tails.update(0); wisps.update(dt);
  petals.update(dt, (o) => { o.vx += Math.sin(now * 1.3 + o.size * 90) * dt * 0.8; return o.y < -1.5; }); streaks.update(dt);
}

// ---- All together: press on the last beat ----
let beat = null, wishing = null;
const HEART = { x: 0, y: 6.6 };
function press() {
  if (!beat || beat.judged || !me.in) return false;
  const off = beat.t - NOW; if (off < -0.7 || off > 0.55) return false;
  beat.judged = true;
  if (Math.abs(off) <= 0.34) { me.beat = beat.id; $("beat").classList.add("yes"); $("beatword").textContent = "In time!"; sfx.dry(); const m = team.get("me"); if (m) { m.cast = 1; const [r, g, b] = TEAM[me.c].tint; rings.put({ x: m.x, y: m.y + 0.8, size: 0.5, grow: 9, life: 0.7, fade: true, r, g, b }); } }
  else { $("beat").classList.add("no"); $("beatword").textContent = off < 0 ? "Just early" : "Just late"; }
  return true;
}
function stepBeat(dt) {
  const q = world.beat;
  if (!q) { beat = null; $("beat").hidden = true; }
  else {
    if (!beat || beat.id !== q.id) { beat = { id: q.id, t: q.t, judged: false, fired: q.n > 0, shown: -1 }; $("say").classList.remove("on"); $("beat").className = ""; $("beatword").textContent = "All together"; }
    beat.t += dt; if (host || Math.abs(beat.t - q.t) > 0.2) beat.t = q.t;
    const left = NOW - beat.t, k = Math.floor(beat.t / 0.8), show = me.in && beat.t < NOW + 0.7;
    $("beat").hidden = !show;
    if (k !== beat.shown && beat.t < NOW + 0.3) { beat.shown = k; if (show) sfx.count(k); $("beatnum").textContent = ["3", "2", "1"][k - 1] ?? (k > 3 ? "" : ""); if (k === 4 && !beat.judged) $("beatword").textContent = "Now!"; $("beatnum").animate?.([{ transform: "scale(1.7)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,1.6,.5,1)" }); }
    if (k === 0) $("beatword").textContent = "All together"; else if (k < 4 && !beat.judged) $("beatword").textContent = "Press when the rings meet";
    $("beatring").style.transform = `scale(${Math.max(1, 1 + left * 0.62)})`; $("beatring").style.opacity = String(Math.min(1, 1.5 - left * 0.35));
    // Light gathers round everyone while they wait
    if (left > 0) for (const m of team.values()) if (!m.leaving && Math.random() < dt * 26) { const a = rnd(0, 6.3), [r, g, b] = TEAM[m.c].tint; glints.put({ x: m.x + Math.cos(a) * 1.5, y: m.y + 0.8 + Math.sin(a) * 1.5, vx: -Math.cos(a) * 2.6, vy: -Math.sin(a) * 2.6, size: 0.32, life: 0.55, r, g, b, glow: 1.5 }); }
    if (q.n && !beat.fired) { beat.fired = true; if (me.beat === q.id && q.n >= q.of) stint.all = true; wishing = { t: 0, f: q.n / q.of, all: q.n >= q.of, from: [...team.values()].filter((m) => !m.leaving) }; sfx.wish(); if (me.in) { me.soggy = false; say(wishing.all ? "All together!" : `${q.n} of ${q.of}`, wishing.all ? "" : "Everyone in time makes it huge", 1.7, "sunny"); } }
  }
  if (!wishing) return;
  const w = wishing, before = w.t; w.t += dt;
  if (w.t < 1) for (const m of w.from) for (let i = 0; i < 2; i++) { const p = Math.min(1, w.t + rnd(0, 0.06)) ** 1.6, [r, g, b] = TEAM[m.c].tint, a = p * 9 + m.c * 1.3, out = Math.sin(p * Math.PI) * 1.7; glints.put({ x: m.x + (HEART.x - m.x) * p + Math.cos(a) * out, y: m.y + 1 + (HEART.y - m.y - 1) * p + Math.sin(a) * out * 0.6, size: rnd(0.4, 0.75), life: 0.7, fade: true, twinkle: true, r, g, b, glow: 1.8 }); }
  if (before < 0.75 && w.t >= 0.75) { stars.put({ x: HEART.x, y: HEART.y, turn: 0, size: 1.6 + 2.6 * w.f, life: WISH - 0.75, rainbow: true, tint: [1, 1, 1], huge: true, still: true, done: new Set(sulks.keys()), power: 0 }); }
  if (w.t > 0.6 && w.t < WISH) auras.put({ steady: true, x: HEART.x, y: HEART.y, size: 5 + w.t * 4 * w.f, r: 1, g: 0.85, b: 0.6, a: 0.35 });
  if (w.t >= WISH) {
    mood.blast = 0.35 + 0.65 * w.f; shake = 0.5 + 0.6 * w.f; wishing = null; rain.items = [];
    for (let i = 0; i < (w.all ? 3 : 1); i++) { const [r, g, b] = RAINBOW[i]; rings.put({ x: HEART.x, y: HEART.y, size: 0.5 + i * 0.6, grow: 24 - i * 2.4, life: 1.1, fade: true, r, g, b, a: 0.2 }); }
    for (let i = 0; i < (w.all ? 36 : 12); i++) { const a = (i / (w.all ? 36 : 12)) * 6.283, v = 7 + (i % 3) * 3; stars.put({ x: HEART.x, y: HEART.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 0.55 + (i % 3) * 0.2, life: 1.3, tint: RAINBOW[i % 6], power: 0 }); }
    for (let i = 0; i < (w.all ? 110 : 40); i++) { const a = rnd(0, 6.3), v = rnd(2, 12), [r, g, b] = RAINBOW[i % 6]; glints.put({ x: HEART.x, y: HEART.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, fall: 2, size: rnd(0.3, 0.7), life: rnd(0.9, 2.2), fade: true, twinkle: true, r, g, b, glow: 1.6 }); }
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.3); wisps.put({ x: HEART.x + Math.cos(a), y: HEART.y + Math.sin(a), vx: Math.cos(a) * 5, vy: Math.sin(a) * 4, size: rnd(1, 2), grow: 2, life: 1.2, fade: true, a: 0.22 }); }
  }
}

/** Match the sulks drawn to the ones in the world, and work out what became of the ones that went. */
function drawSulks(list, dt) {
  const seen = new Set();
  for (const s of list) {
    seen.add(s.id);
    let d = sulks.get(s.id);
    if (!d) { d = new Sulk(scene, s); d.volley = s.volley; sulks.set(s.id, d); }
    const k = host ? 1 : Math.min(1, dt * 9);
    d.x += (s.x - d.x) * k; d.y += (s.y - d.y) * k; d.hp = s.hp;
    if (s.volley > d.volley) { d.volley = s.volley; for (const o of dropsOf(s)) rain.put({ ...o, size: 0.36, long: 1.45, turn: Math.atan2(o.vx, -o.vy), life: 8 }); d.jolt = 0.7; }
  }
  for (const [id, d] of sulks) {
    if (!seen.has(id) && !d.out) {
      if (d.y < -0.4 || d.y > 14 || world.phase === "lost" || (world.phase === "boss" && d.kind < 3)) { d.remove(); sulks.delete(id); continue; }
      d.out = 0.01; burst(d);
      if (me.in && me.hits[id]) me.cheered++;
      delete me.hits[id];
    }
    if (!d.update(dt)) sulks.delete(id);
  }
}

// ---- You ----
const held = { on: false, id: null, x: 0, y: 0 }, keys = new Set();
const perPixel = () => (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
canvas.addEventListener("pointerdown", (e) => { press(); if (held.on) return; Object.assign(held, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} });
canvas.addEventListener("pointermove", (e) => {
  if (!held.on || e.pointerId !== held.id || !me.in) return;
  const k = perPixel() * 1.25; // a little further than the thumb, so nobody has to stretch
  if (!me.soggy) { me.x = clamp(me.x + (e.clientX - held.x) * k, -SIDE, SIDE); me.y = clamp(me.y - (e.clientY - held.y) * k, FLOOR, ceiling(world.sulks)); }
  held.x = e.clientX; held.y = e.clientY;
});
for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, (e) => { if (e.pointerId === held.id) held.on = false; });
addEventListener("keydown", (e) => { if (/^Arrow/.test(e.key) && me.in) { keys.add(e.key); e.preventDefault(); } if (e.key === "Escape" && me.in) dipOut(); if (e.key === " " && me.in) { if (!e.repeat && !press()) starMove(); e.preventDefault(); } if (/^w$/i.test(e.key) && me.in && !e.repeat && !e.metaKey && !e.ctrlKey) $("wave").click(); });
addEventListener("keyup", (e) => keys.delete(e.key));
addEventListener("blur", () => keys.clear());

function stepMe(dt) {
  if (!me.in) return;
  if (!me.soggy) {
    const v = 5.5 * dt;
    me.x = clamp(me.x + (keys.has("ArrowRight") - keys.has("ArrowLeft")) * v, -SIDE, SIDE);
    me.y = clamp(me.y + (keys.has("ArrowUp") - keys.has("ArrowDown")) * v, FLOOR, CEIL);
  }
  me.y = Math.min(me.y, ceiling(world.sulks));
  me.safe = Math.max(0, me.safe - dt);
  if (me.soggy) {
    me.dry -= dt * (players().some((o) => o.key !== "me" && !o.soggy && Math.hypot(o.x - me.x, o.y - me.y) < 1.05) ? 7 : 1);
    if (me.dry < 0) { me.soggy = false; me.safe = 1.2; sfx.dry(); for (let i = 0; i < 8; i++) hearts.put({ x: me.x, y: me.y + 0.8, vx: Math.cos(i) * 1.6, vy: Math.sin(i) * 1.6, size: 0.3, life: 0.7, fade: true, r: 1, g: 0.5, b: 0.65 }); }
  }
}
function wet(o) {
  for (const p of players()) if (!p.soggy && Math.hypot(o.x - p.x, o.y - p.y - 0.55) < 0.4) {
    if (p.key === "me") { if (me.safe) return false; me.soggy = true; me.dry = dryTime(me.c); sfx.wet(); shake = 0.25; if (!tipped.dry && !beat && !wishing) { tipped.dry = true; say("Soggy!", "A friend who flies close will dry you off", 2.4); } }
    for (let i = 0; i < 12; i++) { const a = rnd(0.2, 2.94), v = rnd(1.5, 4); glints.put({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, fall: 9, size: rnd(0.1, 0.26), life: rnd(0.4, 0.7), fade: true, r: 0.6, g: 0.86, b: 1, glow: 1.5 }); }
    rings.put({ x: o.x, y: o.y, size: 0.3, grow: 3.4, long: 0.4, life: 0.5, fade: true, r: 0.6, g: 0.85, b: 1, a: 0.8 }); rings.put({ x: o.x, y: o.y - 0.1, size: 0.2, grow: 2, long: 0.4, life: 0.6, fade: true, r: 0.8, g: 0.95, b: 1, a: 0.6 });
    return true;
  }
  return o.y < -1;
}

// ---- Who runs the world ----
/** Of everyone with the page open, the one whose label comes first runs the world. People who are playing come before people who are looking. */
function electHost() {
  const ps = live.others(), rank = (inside, key) => (inside ? "0" : "1") + key, mine = rank(me.in, live.me());
  const best = ps.filter((p) => p.presence.g || !host).map((p) => [rank(p.presence.in, p.peer), p]).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0];
  const first = ps.map((p) => [rank(p.presence.in, p.peer), p]).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0];
  let other = first && first[0] < mine ? first[1] : null;
  // Until the new one has taken over, keep listening to the old one.
  if (other && !other.presence.g) other = host ? null : best?.[1]?.presence.g ? best[1] : other;
  if (other) { const beat = `${other.peer}${other.updatedAt}`; if (beat !== lastBeat) { lastBeat = beat; heardAt = now; } if (now - heardAt > 3) other = null; }
  if (other) { host = false; last = readWorld(other.presence.g) ?? last; return; }
  if (!host) { host = true; if (last) { world = World.from(last); for (const p of people()) for (const id in p.hits) world.heard[`${p.key} ${id}`] = Number(p.hits[id]) || 0; } }
}
const people = () => [...(me.in ? [{ key: "me", ...me }] : []), ...live.others().filter((p) => p.presence.in).map((p) => ({ key: `p${p.peer}`, ...readPerson(p.presence) }))];
const players = () => [...people(), ...world.bots.map((b) => ({ key: `b${b.c}`, ...b }))].slice(0, 8);

let sendIn = 0;
function tell(dt) {
  if ((sendIn -= dt) > 0) return;
  sendIn = 0.1;
  const r = (v) => Math.round(v * 100) / 100;
  live.say({ v: 1, on: !document.hidden, in: me.in ? 1 : 0, c: me.c, x: r(me.x), y: r(me.y), s: me.soggy ? 1 : 0, w: me.waves, z: me.z, b: me.beat, h: me.hits, g: host ? { ...world.pack(), k: Math.round(now * 10) } : null });
}

// ---- In and out ----
let pick = 0;
function choose(c) {
  pick = c;
  for (const b of $("who").children) b.setAttribute("aria-pressed", Number(b.dataset.c) === c);
  const t = TEAM[c];
  const quick = t.speed > 55 ? ", fast" : t.strength > 50 ? " that count for more" : t.luck > 50 ? ", and sometimes a huge one" : t.health > 85 ? ", and dries off quickly" : "";
  $("throws").innerHTML = ""; const b = document.createElement("b"); b.textContent = `${t.name} throws ${t.hue} stars${quick}.`; $("throws").append(b, ` Star move: ${MOVES[t.move][0]}, ${MOVES[t.move][1]}.`);
  $("sheet").style.setProperty("--tint", `rgb(${t.tint.map((v) => Math.round(255 * v ** 0.6)).join(" ")})`);
}
TEAM.slice(0, YOURS).forEach((t, c) => { const b = document.createElement("button"), i = new Image(); i.src = `/cards/${t.id}.webp`; i.alt = t.name; i.draggable = false; b.append(i); b.dataset.c = c; b.onclick = () => choose(c); $("who").append(b); });
choose(0);
function dropIn() {
  if (live.findSky(PLACES)) { lastBeat = ""; electHost(); }
  const old = world.bots.find((b) => b.c === pick);
  Object.assign(me, { in: true, c: pick, x: old?.x ?? 0, y: old?.y ?? 2, soggy: false, safe: 2, hits: {}, cheered: 0, since: now, light: 0.35 }); stint.secs = 0; stint.all = false; stint.stars = 0;
  $("sheet").hidden = $("home").hidden = true; $("out").hidden = $("wave").hidden = $("move").hidden = false; $("movename").textContent = MOVES[TEAM[pick].move][0]; document.body.classList.add("playing");
  resize();
  say("You're in", "Drag anywhere to fly. The stars throw themselves.", 3);
  sfx.dry();
}
function dipOut() {
  const t = TEAM[me.c], secs = Math.round(now - me.since), n = me.cheered;
  if (host) world.bots = [{ ...world.bot(me.c, me.x, me.y), waves: me.waves }, ...world.bots];
  me.in = false; keys.clear(); held.on = false;
  $("title").textContent = "See you later";
  $("blurb").textContent = `You played for ${secs < 60 ? `${secs} seconds` : `${Math.floor(secs / 60)} min ${secs % 60} s`} and helped cheer up ${n} ${n === 1 ? "cloud" : "clouds"}. ${t.name} is carrying on without you.${stint.stars ? ` You earned ${stint.stars} Stars.` : ""}`;
  $("go").textContent = "Drop back in"; $("pack").hidden = !page?.newcomer;
  $("sheet").hidden = $("home").hidden = false; $("out").hidden = $("wave").hidden = $("move").hidden = true; document.body.classList.remove("playing");
  $("say").classList.remove("on");
  resize();
}
$("go").onclick = dropIn;
$("home").onclick = () => page?.leave(); $("pack").onclick = () => page?.firstPack();
$("home").textContent = page?.newcomer ? "Finiboo" : "My Guys";
$("out").onclick = dipOut;
$("wave").onclick = () => { me.waves++; };
$("move").onpointerdown = (e) => { if (press()) e.currentTarget.dataset.used = "1"; };
$("move").onclick = (e) => { if (e.currentTarget.dataset.used) { delete e.currentTarget.dataset.used; return; } starMove(); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (me.in) dipOut(); live.say({ on: false, in: 0, g: null }); } });

/** The sun at the top fills as sulks cheer up. When the Big Sulk is here it shows how cross they still are. */
let shownSun = "";
function meter() {
  const boss = world.sulks.find((s) => s.kind === 3), v = world.phase === "boss" ? clamp((boss?.hp ?? KIND[3].hp) / KIND[3].hp, 0, 1) : world.phase === "party" ? 1 : world.sun, text = `${world.phase}${Math.round(v * 200)}`;
  if (text === shownSun) return;
  shownSun = text; $("sun").className = world.phase; $("fill").style.transform = `scaleX(${v})`; $("sunword").textContent = world.phase === "boss" ? "The Big Sulk" : world.phase === "party" ? "Sunshine" : world.phase === "lost" ? "Rained off" : "Bring back the sun";
}

// ---- Every frame ----
let sway = 0, sceneFor = 0, warned = false;
// ---- Stars ----
/** The page around the game keeps the count (game/sulkPay.ts). It says what a round pays, and 0 while Stars are switched off. */
const LEAST = 20; // seconds of a round you have to be there for
const stint = { secs: 0, all: false, stars: 0 };
function prize(won) {
  if (!me.in) return "";
  const n = stint.secs < LEAST ? 0 : page?.round?.({ won, sky: world.round % 3, together: stint.all, fini: TEAM[me.c].id }) ?? 0;
  if (!n) return "";
  stint.stars += n; sfx.prize();
  for (let i = 0; i < Math.min(30, n); i++) { const a = rnd(0, 6.3); glints.put({ x: me.x + Math.cos(a) * 0.3, y: me.y + 0.9, vx: Math.cos(a) * rnd(1, 4), vy: Math.sin(a) * rnd(1, 4) + 2, fall: 3, size: rnd(0.25, 0.5), life: rnd(0.9, 1.7), fade: true, twinkle: true, r: 1, g: 0.8, b: 0.3, glow: 1.6 }); }
  return `+${n} Stars`;
}
function step(dt) {
  now += dt;
  electHost();
  stepMe(dt);
  if (host) { world.step(dt, people()); world.wetBots(dt); last = world.pack(); }
  else if (last) Object.assign(world, { sun: last.m, phase: last.p, clock: last.t, round: last.r, lost: last.e, next: last.n, sulks: readSulks(last), bots: readBots(last), beat: readBeat(last) });
  if (world.phase !== wasPhase) {
    if (world.phase === "boss") { say("The Big Sulk", me.in ? "Fly close together to throw rainbows" : "Heavy, with a chance of tantrums", 3.4, "boss"); sceneFor = 3.2; strike(); shake = 0.8; sfx.thunder(); }
    if (world.phase === "party") { me.hits = {}; say(world.round % 3 === 2 ? "Moonlight!" : "Sunshine!", prize(true), 4.5, "sunny"); rain.items = []; }
    if (world.phase === "lost") { me.hits = {}; rain.items = []; say("Rained off!", prize(false) || "The sulks won that one", 4.5, "boss"); strike(); shake = 0.6; sfx.lost(); }
    if (world.phase === "play") { stint.secs = 0; stint.all = false; if (wasPhase === "lost" && me.in) say("Have another go", "The sulks are a little softer this time", 2.4); }
    warned = false;
    wasPhase = world.phase;
  }
  if (me.in && (world.phase === "play" || world.phase === "boss")) stint.secs += dt;
  const danger = world.phase === "boss" ? world.clock > SINK - 9 : world.phase === "play" && world.sun < 0.13; $("sun").classList.toggle("danger", danger);
  if (danger && !warned && !beat && !wishing && me.in) { warned = true; say(world.phase === "boss" ? "He's sinking!" : "It's getting dark!", world.phase === "boss" ? "Cheer him up before he lands on you" : "Don't let the sulks slip past", 2.2, "boss"); }
  const all = players();
  drawTeam(all);
  for (const p of all) { const m = team.get(p.key); if (m) throwFrom(p, m, dt); }
  auras.items = auras.items.filter((o) => !o.steady);
  runBeams(dt);
  stepBeat(dt);
  drawSulks(world.sulks, dt);
  if (me.in && !beat && !wishing && !tipped.huddle && team.get("me")?.huddle && world.phase === "play") { tipped.huddle = true; say("Huddle!", "Three together throw rainbows", 2); }
    for (const m of team.values()) {
    if (m.huddle && Math.random() < dt * 9) { const a = rnd(0, 6.3), [r, g, b] = RAINBOW[Math.floor(rnd(0, 6))]; glints.put({ x: m.x + Math.cos(a) * 0.8, y: m.y + 0.8 + Math.sin(a) * 0.9, vy: 0.8, size: 0.4, life: 0.7, fade: true, twinkle: true, r, g, b, glow: 1.4 }); }
    if (!m.leaving && !m.soggy) { const [r, g, b] = TEAM[m.c].tint, mine = m.key === "me" && me.light >= 1; auras.put({ steady: true, x: m.x, y: m.y + 0.85, size: mine ? 4.2 + Math.sin(now * 6) * 0.4 : 3, r, g, b, a: mine ? 0.28 : 0.06 }); }
  }
  for (const [k, m] of team) if (!m.update(dt)) team.delete(k);
  stars.update(dt, landed);
  rain.update(dt, (o) => !o.dud && wet(o));
  motes.update(dt, (o) => { const k = Math.min(1, dt * (2 + o.age * 9)), dx = me.x - o.x, dy = me.y + 0.8 - o.y, d = Math.hypot(dx, dy) || 1; if (!me.in) return true; if (o.age > 0.25) { o.vx += ((dx / d) * 15 - o.vx) * k; o.vy += ((dy / d) * 15 - o.vy) * k; } if (d < 0.5) { me.light = Math.min(1, me.light + 0.016); return true; } });
  weather(dt);
  glints.update(dt); hearts.update(dt); auras.update(dt); rings.update(dt);
  if (me.in && me.light >= 1 && !tipped.move && !beat && !wishing && world.phase !== "party" && world.phase !== "lost") { tipped.move = true; say("Star move ready", "Press the glowing star", 2.2); }
  $("move").style.setProperty("--full", `${Math.round(me.light * 100)}%`); $("move").classList.toggle("ready", me.light >= 1); $("move").disabled = me.light < 1;
  const sun = world.phase === "party" ? 1.2 : world.phase === "boss" ? 0.06 + 0.3 * (1 - clamp((world.sulks[0]?.hp ?? 1) / KIND[3].hp, 0, 1)) : 0.12 + world.sun * 0.86;
  mood.rainbow = world.phase === "party" ? 1 : 0;
  sway += ((me.in ? me.x : Math.sin(now * 0.25) * 2) - sway) * Math.min(1, dt * 3);
  moveScenery(dt, camera.aspect, covered / innerHeight, sway, world.round, sun);
  bounce.color.copy(light.amb).lerp(WHITE, 0.55); bounce.groundColor.copy(light.amb).lerp(WHITE, 0.2); bounce.intensity = 1.7 + Math.min(1, mood.sun) * 0.25; lamp.color.copy(light.key).lerp(WHITE, 0.45); lamp.intensity = 1.05 + Math.min(1, mood.sun) * 0.6 + mood.flash; edge.color.copy(light.rim); edge.intensity = 1.6;
  shake = Math.max(0, shake - dt * 1.6); const q = still ? 0 : shake * shake * 0.35; camera.position.x = sway * 0.1 + Math.sin(now * 61) * q; camera.rotation.z = Math.sin(now * 47) * q * 0.03;
  music(world.phase === "boss" ? "boss" : world.phase === "party" ? "party" : world.sun > 0.45 ? "sunny" : "storm");
  sceneFor = Math.max(0, sceneFor - dt); document.body.classList.toggle("scene", sceneFor > 0);
  meter();
  if (now > sayUntil) $("say").classList.remove("on");
  const n = people().length, text = n ? `${n} ${n === 1 ? "person" : "people"}, ${world.bots.length} Finiboos` : `${world.bots.length} Finiboos playing`;
  if ($("here").textContent !== text) $("here").textContent = text;
  tell(dt);
}
const WHITE = new THREE.Color("#ffffff"), draw = () => lens.draw(scene, camera);
let before = 0, running = true, slow = 0, seen = 0;
/** If a phone can't keep up, soften the picture a little before anything stutters. */
function keepUp(ms) { if (ms > 200 || ++seen < 90) return; slow += (ms - slow) * 0.03; if (slow > 23 && (sharp > 1 || lens.glow)) { if (sharp > 1) { sharp = Math.max(1, sharp - 0.35); resize(); } else lens.glow = false; seen = 0; slow = 16; } }
function loop(t) { if (!running) return; requestAnimationFrame(loop); keepUp(t - before); const dt = Math.min(0.05, (t - before) / 1000 || 0.016); before = t; step(dt); draw(); }

resize();
async function begin() {
await Promise.allSettled([0, 1, 2, 3, 4].map((c) => loadFiniboo(TEAM[c].id)));
for (const kind of [0, 1, 2, 3]) new Sulk(scene, { kind, x: 0, y: -50 }).remove(); // shape them now, so nothing stops for it later
$("go").disabled = false; $("go").textContent = "Drop in";
resize();
new ResizeObserver(resize).observe($("sheet"));
// For testing by hand: stop the clock, then step it.
if (import.meta.env.DEV) window.sulk = { press, get beat() { return beat; }, stop: () => { running = false; }, step, draw, me, starMove, get world() { return world; }, get host() { return host; }, team, people };
requestAnimationFrame(loop);
live.connect();
}
if (window.parent === window) location.replace("/sulk"); else void begin();
