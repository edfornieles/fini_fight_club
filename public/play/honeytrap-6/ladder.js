// The Corporate Ladder: up the outside of his own building, one ledge at a time. The rules are in tower.js, the building in climb.js.
import * as S from "./stage.js";
import * as A from "./sound.js";
import * as L from "./lush.js";
import * as Q from "./sets2.js";
import * as C from "./climb.js";
import { Climb, STEP, PER, TOP, COLS, SEE, NEED } from "./tower.js";
import { BOSS as HIM } from "./names.js";
import { $, cast, T, at, cam, over, always, soft, prop, rest, show, track } from "./direct.js";
import { R, V3, PI, set, title, again, calm } from "./late.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HIGH = STEP * PER / 5, SIZE = .8;
const NAMES = ["Reception", "Human Resources", "Marketing", "Engineering", "Finance", "Executive"];
/** Who's in the way on each floor. If they're all busy, anybody will do. */
const STAFF = [["Guard", "Guard2", "Snap"], ["Velour", "Mortimer", "Contessa"], ["Fandancer", "Mirrorball", "Topper"], ["Monocle", "Chef", "Turnip"], ["Humphrey", "Blue", "Tall"], ["Guard", "Guard2", "Monocle"]], ALL = [...new Set(STAFF.flat())];
const OUCH = [["Not on my shift!", "Visitors sign in!"], ["Fill in a form!", "Take a seat!"], ["Off brand!", "Love it. No."], ["Have you tried falling?", "Wrong password!"], ["Not in the budget!", "Receipts, please!"], ["Security!", "He’s in a meeting!"]];
let kit = null;
/** Everything the building is made of, made once and used again. */
function build() {
  if (kit) return kit; const S1 = new T.Group(), k = kit = { root: S1, storeys: [], ledges: {}, free: {}, falls: {} };
  const kinds = NAMES.map((_, i) => { const g = new T.Group(); C.storey(g, 0, i, { sign: false, trim: ["#a98598", "#9a7ba8", "#b0808c", "#7f86b0", "#86a096", "#84648c"][i], dim: .72 }); return C.bake(g); }), signs = NAMES.map((_, i) => { const g = new T.Group(); C.plate(g, i); return g; });
  for (let n = 0; n < 32; n++) { const f = Math.min(5, Math.floor(n / 5)), g = kinds[f].clone(); g.scale.y = HIGH / C.HIGH; g.position.y = n * HIGH - .9; if (n % 5 === 1) g.add(signs[f]); S1.add(g); k.storeys.push(g); }
  for (const [n, make] of [["ledge", C.ledge], ["balcony", C.balcony], ["cooler", C.cooler]]) { const g = new T.Group(); make(g, 0, 0); k.ledges[n] = C.bake(g); k.free[n] = []; }
  k.mascot = C.bake(C.mascot()); k.free.mascot = []; k.free.chip = []; k.falls = C.FALLING.map((f) => C.bake(f()));
  // the pavement he starts from, and the window he's going to
  const st = new T.MeshStandardMaterial({ roughness: .9, map: S.paper(512, 256, (c) => { c.fillStyle = "#8d6f8e"; c.fillRect(0, 0, 512, 256); c.fillStyle = "#c9a3b4"; c.fillRect(0, 0, 512, 16); c.strokeStyle = "#6f5474"; c.lineWidth = 3; for (let y = 0; y < 6; y++) for (let x = 0; x < 13; x++) c.strokeRect(x * 42 - (y % 2) * 21, 16 + y * 42, 42, 42); }) }), pave = S.add(S1, new T.BoxGeometry(16, 5, 3), st, 0, -2.5, -.95); pave.receiveShadow = true; k.pave = pave;
  const top = k.top = new T.Group(); S.add(top, R.box(2.7, 2.5, .2, .3, .05), S.gold(), 0, 1.05, -.6); S.add(top, new T.PlaneGeometry(2.4, 2.2), new T.MeshBasicMaterial({ color: "#ffd9a0" }), 0, 1.05, -.48); for (const [w, h, x, y] of [[.07, 2.2, 0, 1.05], [2.4, .07, 0, 1.4]]) S.add(top, new T.BoxGeometry(w, h, .06), S.gold(), x, y, -.44); const light = S.shine("255,214,140", .8, 4.2); light.position.set(0, 1.1, -.3); top.add(light); C.ledge(top, 0, 0, 2.6); top.position.y = TOP * STEP; S1.add(top);
  k.stripes = [0, 1, 2].map((i) => { const m = new T.Mesh(new T.PlaneGeometry(.95, 14), new T.MeshBasicMaterial({ color: "#ff3d5f", transparent: true, opacity: 0, depthWrite: false })); m.position.set(COLS[i], 4, -.02); m.renderOrder = 4; m.visible = false; return m; }); return k;
}
export const warm = () => { build(); };
const take = (kind, from) => { const o = kit.free[kind].pop() ?? from.clone(); o.visible = true; o.kind = kind; S.scene.add(o); return o; }, give = (o) => { o.removeFromParent(); kit.free[o.kind].push(o); };
const where = (i) => ["ledge", "balcony", "ledge", "cooler", "balcony"][(i * 7 + 3) % 5];

/** Where the next go starts: the first row of the floor he was on, or 0 for the pavement. */
const keep = (r) => { const f = Math.min(5, Math.floor((r - 1) / PER)); return f > 0 ? f * PER + 1 : 0; };
/** Plays until he's at the top or in the bin. Gives back { won, floor, hurt, t }. */
export async function ladder(ctx, { level = "normal", seed = (Math.random() * 1e9) | 0, coach = true, first = true, from = 0 } = {}) {
  const k = build(); stageSet(); const sim = new Climb({ seed, level, from }), him = cast[HIM].body, low = Math.min(120, innerHeight * .13), shot = cam([0, SEE / 2 - .25, 0], [.1, -.1, 1], 4.45, { tall: SEE - .3, push: 0, low }); A.tune("chase"); A.hush(1.05); him.scale.setScalar(SIZE); at(HIM, 0, .12, 0, "custom_breathe", { eyes: "own", mouth: "flat", brows: "angry" }); him.scale.setScalar(SIZE);
  show("hud", `<div class=row><span id=lead></span><span id=clock></span></div><div class="bar pips">${"<i></i>".repeat(NEED)}</div><p id=cue></p>`); const pips = [...document.querySelectorAll("#hud .pips i")]; $("tags").hidden = false; $("tags").innerHTML = "";
  const spot = V3(0, 0, 0), seat = (x, y, z = .1) => { spot.set(x, y, z).project(S.camera); return [(spot.x + 1) / 2 * innerWidth, (1 - spot.y) / 2 * innerHeight]; };
  const pop = (text, x, y, cls = "") => { if ($("tags").childElementCount > 8) return; const e = document.createElement("span"), [a, b] = seat(x, y); e.className = "tag pop " + cls; e.textContent = text; $("tags").append(e); const w = e.offsetWidth / 2 + 10; e.style.left = clamp(a, w, innerWidth - w) + "px"; e.style.top = clamp(b, 128, innerHeight - 90) + "px"; setTimeout(() => e.remove(), 1000); };
  let cueEnds = 0, live = false, clock = 0, mood = "", moodT = 0, dirTo = 0, face = 0, squash = 0, shake = 0, floor = -1, spin = 0, idle = ""; const cue = (t, long = 1.4) => { cueEnds = clock + long; $("cue").textContent = t; }, act = (m, o) => { if (idle !== m) { idle = m; cast[HIM].play(m, { fade: .1, ...o }); } }, feel = (m, t) => { mood = m; moodT = t; };
  // ---- fingers and keys
  const canvas = document.querySelector("canvas"); let start = null; const press = (d) => { if (!live) return; sim.go(d); hear(); }, tapAt = (x) => { const row = sim.rows[Math.min(TOP, sim.you.r + 1)]; if (row.length < 2) return press(1); const y = (sim.you.r + 1) * STEP - sim.low; press(Math.abs(seat(COLS[row[0].c], y)[0] - x) <= Math.abs(seat(COLS[row[1].c], y)[0] - x) ? -1 : 1); };
  const down = (e) => { start = { x: e.clientX, used: false }; }, slide = (e) => { if (!start || start.used || Math.abs(e.clientX - start.x) < 22) return; start.used = true; press(Math.sign(e.clientX - start.x)); }, up = (e) => { if (start && !start.used) tapAt(e.clientX); start = null; }, key = (e) => { const d = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }[e.key]; if (d && !e.repeat) { e.preventDefault(); press(d); } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", slide); canvas.addEventListener("pointerup", up); addEventListener("keydown", key); const off = () => { canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", slide); canvas.removeEventListener("pointerup", up); removeEventListener("keydown", key); };
  // ---- the rows you can see
  const rows = new Map(), falling = new Map(), busy = new Set(), Y = (y) => y - sim.low;
  const staff = (f) => STAFF[f].concat(ALL).find((n) => cast[n] && !busy.has(n)), rowIn = (r) => { const f = Math.min(5, Math.floor((r - 1) / PER)), all = sim.rows[r].map((l, i) => { const x = COLS[l.c], o = { l, x, things: [] }; if (r === 0 || r === TOP) return o; const n = where(r * 2 + i); o.ledge = take(n, kit.ledges[n]); if (l.what === "spring") o.spring = take("mascot", kit.mascot); if (l.chip) { o.chip = kit.free.chip.pop() ?? Object.assign(Q.makeChip("gold", .23), { kind: "chip" }); o.chip.visible = true; S.scene.add(o.chip); } if (l.what === "guard") { o.who = staff(f); if (o.who) { busy.add(o.who); const b = cast[o.who].body; at(o.who, x, 0, 0, "custom_breathe", { eyes: "own", mouth: "frown", brows: "angry" }, { speed: .9 + i * .2 }); b.scale.setScalar(SIZE * .95); } } return o; }); rows.set(r, all); };
  const rowOut = (r) => { for (const o of rows.get(r)) { if (o.ledge) give(o.ledge); if (o.spring) give(o.spring); if (o.chip) give(o.chip); if (o.who) { busy.delete(o.who); S.put(o.who); } } rows.delete(r); };
  const burst = (x, y, n, cols) => L.confetti.toss(x, y, .35, calm ? n >> 1 : n, { up: 2.2, wide: 1.3, colors: cols });
  function hear() {
    for (const e of sim.said.splice(0)) { const y = sim.you, wy = Y(y.y); if (e.what === "jump") { A.sfx.boing(); dirTo = e.d; if ($("cue").dataset.coach) { $("cue").dataset.coach = ""; $("cue").textContent = ""; } }
      else if (e.what === "land") { squash = 1; if (!e.hurt) A.sfx.step(); }
      else if (e.what === "chip") { A.sfx.catch(5, e.n); burst(y.x, wy + .7, 8, ["#ffd257", "#ffe9a8"]); if (e.n < NEED) pop(e.n === NEED - 1 ? "One more!" : `${e.n} of ${NEED}`, y.x, wy + 1.5, "love"); feel("chip", .5); }
      else if (e.what === "fly") { A.sfx.boom(); A.sfx.cheer(); pop("CHIP POWER!", 0, Math.min(SEE - 1.6, wy + 2.4), "big love"); feel("fly", 1.1); navigator.vibrate?.([20, 20, 40]); }
      else if (e.what === "spring") { A.sfx.squeak(); A.sfx.boing(); feel("chip", .6); pop("Boing!", y.x, wy + 1.2); }
      else if (e.what === "warn") { A.sfx.tick(.6); }
      else if (e.what === "drop") A.sfx.away();
      else if (e.what === "ouch") { A.sfx.oof(); A.sfx.thud(); shake = 1; feel("ouch", 1); navigator.vibrate?.([30, 30, 50]); const f = Math.min(5, Math.floor(Math.max(0, e.r - 1) / PER)); pop(e.why === "guard" ? OUCH[f][Math.random() * 2 | 0] : ["Ow!", "Not the hair!", "Who throws that?"][Math.random() * 3 | 0], y.from[0], Y(y.from[1]) + 1.5, "bad"); if (e.why === "guard") { const o = rows.get(e.r)?.find((q) => q.who && q.l === sim.ledge(e.r, y.side)) ?? rows.get(e.r)?.find((q) => q.who); if (o) { cast[o.who].play("angry", { fade: .1 }); cast[o.who].face({ eyes: "happy", mouth: "open", brows: "angry" }); } } }
      else if (e.what === "window") A.sfx.sting(); }
  }
  let puff = 0, drift = 0, packed = false;
  always((dt) => {
    if (packed) return; clock += dt; if (live) { for (let left = dt; left > 1e-6 && !sim.over; left -= 1 / 60) sim.step(Math.min(left, 1 / 60)); hear(); } const y = sim.you, f = clamp(Math.floor((y.r - 1) / PER), 0, 5), near = Math.floor(sim.low / STEP) - 1, far = Math.ceil((sim.low + SEE + 2.4) / STEP);
    for (const r of [...rows.keys()]) if (r < near || r > far) rowOut(r); for (let r = Math.max(0, near); r <= Math.min(TOP, far); r++) if (!rows.has(r)) rowIn(r);
    k.root.position.y = -sim.low; k.storeys.forEach((g, i) => { const b = i * HIGH - .9 - sim.low; g.visible = b > -HIGH - 3 && b < SEE + 5; }); k.pave.visible = sim.low < 1; k.top.visible = sim.low > TOP * STEP - 14;
    for (const [r, all] of rows) for (const o of all) { const h = Y(r * STEP); if (o.ledge) o.ledge.position.set(o.x, h, 0); if (o.spring) { const s = squashOf(o, dt, y, r); o.spring.position.set(o.x, h, .08); o.spring.scale.set(1 + s * .3, 1 - s * .45, 1 + s * .2); } if (o.chip) { if (!o.l.chip) { give(o.chip); o.chip = null; } else { o.chip.position.set(o.x + (o.who ? .42 : 0), h + .62 + Math.sin(clock * 4 + r) * .06, .34); o.chip.rotation.set(1.25, 0, clock * 2 + r); } } if (o.who) { const b = cast[o.who].body; b.position.set(o.x, h, .04); b.rotation.y = clamp((y.x - o.x) * .25, -.5, .5); } }
    // him
    moodT = Math.max(0, moodT - dt); squash = Math.max(0, squash - dt * 5); shake = Math.max(0, shake - dt * 2.6); const air = y.jump > 0 || y.fly > 0, kk = air ? 1 - (y.fly || y.jump) / y.long : 0; face += ((air ? dirTo * .75 : 0) - face) * Math.min(1, dt * 14);
    if (live || !sim.over) { him.position.set(y.x, Y(y.y), .12); spin = y.hit ? spin + dt * 13 : y.fly > .3 && !calm ? spin + dt * 15 : 0; him.rotation.set(0, y.fly > 0 ? spin : face, y.hit ? spin : -dirTo * (air ? Math.sin(kk * PI) * .22 : 0)); const q = Math.sin(squash * PI) * .16; him.scale.set(SIZE * (1 + q), SIZE * (1 - q + (air ? .06 : 0)), SIZE * (1 + q)); act(air && !y.hit ? "happy_jump" : "custom_breathe"); }
    const m = y.stun > 0 || (mood === "ouch" && moodT > 0) ? "o" : moodT > 0 ? "y" : Y(y.y) < 1 && sim.started ? "w" : "n"; if (m !== him.looks) { him.looks = m; cast[HIM].face({ o: { eyes: "dizzy", mouth: "wavy", brows: "worried" }, y: { eyes: "stars", mouth: "open", brows: "raised" }, w: { eyes: "wide", mouth: "wavy", brows: "worried" }, n: { eyes: "own", mouth: "flat", brows: "angry" } }[m]); }
    if (y.fly > 0 && (puff -= dt) < 0) { puff = .045; const p = prop(L.smoke(["#ffe08a", "#ffb35c", "#ff8fb8"][Math.random() * 3 | 0], .75, .7), y.x, Y(y.y) + .3, -.05); over(.5, (q) => { p.position.y -= .03; p.scale.setScalar(.7 * (1 - q) + .01); }).then(() => p.removeFromParent()); }
    // whatever is coming down
    k.stripes.forEach((s, i) => { const w = sim.drops.find((d) => d.c === i && (d.wait > 0 || d.y > sim.low + 1)); s.visible = !!w; if (w) s.material.opacity = .16 + .14 * Math.sin(clock * 22); });
    for (const d of sim.drops) if (!falling.has(d.id)) { const o = kit.falls[d.floor].clone(); S.scene.add(o); const e = document.createElement("span"); e.className = "tag cr"; e.textContent = "!"; $("tags").append(e); falling.set(d.id, { o, e, d }); } for (const [id, q] of falling) { const d = q.d, on = sim.drops.includes(d); q.o.position.set(COLS[d.c], Y(d.y) + .3, .45); q.o.rotation.set(clock * 1.7, clock * .9, clock * 2.4); q.o.visible = d.wait <= 0; if (d.wait > 0) { const [a, b] = seat(COLS[d.c], SEE - .9); q.e.style.left = a + "px"; q.e.style.top = Math.max(150, b) + "px"; } else q.e.hidden = true; if (!on) { if (d.hit && !q.done) q.done = 1; q.o.removeFromParent(); q.e.remove(); falling.delete(id); } }
    // each floor has its own weather
    if (live && (drift -= dt) < 0) { drift = .28; const x = (Math.random() - .5) * 4, o = { up: -.2, wide: .8 }; if (f === 1) L.confetti.toss(x, SEE + .3, .5, 3, { ...o, colors: ["#fffaf0", "#ffe0e8", "#e6f0ff"] }); if (f === 2) L.confetti.toss(x, SEE + .3, .5, 2, { ...o, colors: L.PARTY }); if (f === 4) L.confetti.toss(x, SEE + .3, .5, 4, { ...o, colors: ["#5fc489", "#8fe0a8", "#3fa06c"] }); if (f === 3) L.confetti.toss(x, SEE * .6, .3, 2, { ...o, colors: ["#fff3a0", "#9fe8ff"] }); }
    if (live && f !== floor) { floor = f; $("lead").textContent = NAMES[f]; if (y.r > 0) { A.sfx.jingle(); cue(["", "They have a form for this.", "Bounce on the mascots.", "Nothing here works.", "It’s raining money!", "Montague is throwing the furniture."][f], 2); } } $("clock").textContent = `Floor ${Math.min(30, Math.floor(y.r * 30 / TOP) + 1)} of 30`; pips.forEach((p, i) => { p.className = i < sim.chips || y.fly > 0 ? "on" : ""; }); if (cueEnds && clock > cueEnds && !$("cue").dataset.coach) { cueEnds = 0; $("cue").textContent = ""; }
    shot.look[0] = calm ? 0 : Math.sin(clock * 70) * .05 * shake;
  });
  const squashOf = (o, dt, y, r) => { if (y.fly > 0 && y.from && Math.abs(y.from[1] - r * STEP) < .1 && Math.abs(y.from[0] - o.x) < .1) o.q = 1; return Math.sin((o.q = Math.max(0, (o.q ?? 0) - dt * 3)) * PI * 2.5) * (o.q ?? 0); };
  S.scene.add(...k.stripes); window.game = { sim, tower: true, press }; $("white").className = "";
  try {
    await title(ctx, first ? "Take back your chair" : "Up you go again", "The Corporate Ladder", first ? 1.9 : 1.2); if (coach) { $("cue").dataset.coach = "1"; $("cue").textContent = "Tap a ledge to jump to it. Don’t stop."; } live = true; while (!sim.over) await rest(ctx, .04, false); live = false; off();
    if (sim.won) { cast[HIM].face({ eyes: "wide", mouth: "open", brows: "angry" }); act("happy_jump"); over(.3, (q) => { him.position.y = Y(TOP * STEP) + Math.sin(q * PI) * .4; him.position.z = .12 - .4 * q; him.scale.setScalar(SIZE * (1 - .15 * q)); }); await rest(ctx, .28, false); A.sfx.clink(); A.sfx.boom(); $("white").className = "on"; await rest(ctx, .12, false); }
    else { A.tune(""); A.sfx.away(); cast[HIM].face({ eyes: "wide", mouth: "open", brows: "worried" }); act("custom_slip"); const y0 = him.position.y; pop("Oh no.", him.position.x, 2.2, "big bad"); over(.75, (q) => { him.position.y = y0 + .6 * Math.sin(Math.min(1, q * 2) * PI / 2) - 5 * q * q; him.rotation.z = q * 5; }); await rest(ctx, .7, false); $("white").className = "on"; await rest(ctx, .1, false); }
  } finally { packed = true; off(); for (const r of [...rows.keys()]) rowOut(r); for (const q of falling.values()) { q.o.removeFromParent(); q.e.remove(); } k.stripes.forEach((s) => s.removeFromParent()); him.looks = null; k.root.visible = false; $("tags").innerHTML = ""; $("cue") && ($("cue").dataset.coach = ""); }
  $("hud").hidden = true; return { won: sim.won, floor: Math.min(30, Math.floor(sim.you.r * 30 / TOP) + 1), hurt: sim.hurt, t: sim.t, from: Math.max(from, keep(sim.you.r)), where: NAMES[Math.floor(Math.max(from, keep(sim.you.r)) / PER)] };
}
function stageSet() { const k = build(); if (!S.rooms.tower) { const g = S.rooms.tower = new T.Group(); g.visible = false; S.scene.add(g); L.view(g, "view-morning.jpg", { cx: 0, w: 24, top: 15, h: 20, z: -14, x0: -22, x1: 22, more: 1, color: "#d2bcc8" }); L.motes(g, "petal", 34, [-3, 3, 0, 8, -.2, 1.4], { color: "#ffa9c4", seed: 99 }); g.add(k.root); } set("tower", { mood: "out", key: [-3, 8, 6] }); k.root.visible = true; }

/** He misses. The bin's soft, at least. The first time, he writes to her from in there. */
export async function binned(ctx, first, onRead) {
  set("out", { key: [-2.5, 5.5, 5] }); $("white").className = ""; A.tune(""); const bin = again("bin", () => C.bake(C.bin()), .05, 0, .4, 1.05), him = cast[HIM].body, papers = Array.from({ length: 12 }, (_, i) => prop(C.sheet(["#fffaf0", "#ffe0e8", "#e6f0ff"][i % 3]), 0, -5, 0)); at(HIM, .05, .4, .15, "custom_breathe", { eyes: "wide", mouth: "open", brows: "worried" }, { y: 4 }); const shot = cam([0, 1.05, .3], [.1, .1, 1], 3.1, { tall: 3.4, low: Math.min(260, innerHeight * .3) });
  over(.38, (k) => { him.position.y = 4 - 3.62 * k * k; }).then(() => { if (!ctx.live) return; A.sfx.thud(); A.sfx.flop(); A.sfx.paper(); cast[HIM].face({ eyes: "dizzy", mouth: "wavy", brows: "worried" }); over(.4, (k) => { bin.scale.set(1.05 * (1 + Math.sin(k * PI * 2) * .1 * (1 - k)), 1.05 * (1 - Math.sin(k * PI * 2) * .12 * (1 - k)), 1.05); }); papers.forEach((p, i) => { const a = i * 2.4, r = .75 + (i % 4) * .22, w = 1.1 + (i % 3) * .35; over(w, (k) => { p.position.set(.05 + Math.cos(a) * r * Math.min(1, k * 2), .9 + 1.5 * Math.sin(Math.min(1, k * 1.25) * PI * .8) * (1 - k * .5) - .87 * k, .55 + Math.sin(a) * r * .7 * k + .2); p.rotation.set(-1.5 * k, k * 5 * (i % 2 ? 1 : -1) * (1 - k), i); }); }); });
  await rest(ctx, first ? 1.5 : 1.3); if (!first) return; const hat = prop(C.sheet(), .12, 3.2, .5, 1, -1.1, .3, .5); over(.7, (k) => { hat.position.set(.12 + Math.sin(k * 7) * .2 * (1 - k), 3.2 - 1.28 * k, .5); }, soft); await rest(ctx, .9);
  hat.removeFromParent(); track(shot, { look: [.05, 1.15, .4], w: 2.3 }, 2.2); cast[HIM].face({ eyes: "own", mouth: "flat", brows: "raised" }); A.tune("morning"); A.hush(.45); await onRead(ctx, .42, 1.12, .95);
}
/** The picture behind the card when he's fallen: still in the bin. */
export function sulk() { set("out", { key: [-2.5, 5.5, 5] }); again("bin", () => C.bake(C.bin()), .05, 0, .4, 1.05); at(HIM, .05, .4, .1, "custom_breathe", { eyes: "sad", mouth: "frown", brows: "worried" }, { y: .38 }); cam([0, 1.05, .3], [.1, .1, 1], 3.1, { tall: 3.4, low: Math.min(260, innerHeight * .3) }); }
