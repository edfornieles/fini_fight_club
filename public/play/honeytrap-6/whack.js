// Damage Control: headlines pop out of nine holes in his floor and he flattens them with a giant squeaky mallet. The rules are in damage.js.
import * as S from "./stage.js";
import * as A from "./sound.js";
import * as L from "./lush.js";
import { lush } from "./paint.js";
import { Damage, LONG, LAST } from "./damage.js";
import * as F from "./finale.js";
import { BOSS as HIM } from "./names.js";
import { $, cast, T, at, cam, over, always, soft, prop, rest, show, aim } from "./direct.js";
import { R, V3, PI, set, robe, sweat, title, calm } from "./late.js";
/** From here up he gets the winning ending. */
const GOOD_ENOUGH = 50;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = 6.2832, Y = V3(0, 1, 0);
// ---- the headlines: [words, what it's drawn on]. Change them here. Good ones also say what to shout if he flattens them.
const BAD = [["CHIP|SCANDAL!"], ["CAUGHT!", "tv"], ["CEO|IN LOVE?"], ["BREAKING!", "tv"], ["WHERE|IS SHE?"], ["SHARES|CRASH!", "tv"], ["SPY DATE!", "tv"], ["HE CRIED"], ["FIRE HIM!", "tv"], ["HER BAG!"], ["WHO PAID?"], ["OH, JENBOO"]];
const TWIN = [["HER TOO?"], ["MORE|PHOTOS!"], ["AND THE|CHAIR?"]];
const GOOD = [["CUTE CAT", "paper", "Not the cat!", "meow"], ["SUNNY|TODAY", "paper", "Not the sunshine!"], ["PUPPY|PARADE", "tv", "Not the puppies!"], ["BIG|RAINBOW", "tv", "Not the rainbow!"], ["LOST SOCK|FOUND", "paper", "Not the sock!"], ["CAKE FOR|LUNCH", "paper", "Not the cake!"]];
let cards = null; const make = () => (cards ??= [["bad", BAD], ["twin", TWIN], ["good", GOOD]].flatMap(([kind, all]) => all.map(([words, on = "paper", shout, cry]) => { const up = R.newsie(words, kind === "good" ? "good" : "bad", on), flat = R.newsie(words, "ouch", on, kind === "good" ? "good" : "bad"); return { kind, up, flat, h: up.h, shout, cry, busy: false }; })));
let floor = null; const scrap = new T.PlaneGeometry(.13, .09), paperSkin = S.std("#fffaf0", { side: T.DoubleSide });
/** Loads what's slow, before the game needs it. */
export const warm = () => { make(); floor ??= (() => { const g = new T.Group(); R.holes(g); return g; })(); };
/** Plays 25 seconds. Gives back { rep, hits, missed, oops, best }. It can't be lost: the story goes on whatever the score. */
export async function whack(ctx, { level = "normal", pace = 1, seed = (Math.random() * 1e9) | 0, coach = true } = {}) {
  set("pent", { mood: "pentgame", key: [1.5, 6, 3] }); robe(); warm(); prop(floor); A.tune("chase"); A.hush(1); for (const c of cards) c.busy = false;
  const sim = new Damage({ seed, level, pace }), him = cast[HIM].body, drops = sweat(HIM), shot = cam([0, .42, .55], [0, .8, 1], 3.75, { push: 0 }), mal = prop(R.mallet()), head = mal.children.slice(1), stick = mal.children[0]; head.forEach((o) => { o.home = o.position.y - 1.15; });
  at(HIM, .2, 2.8, -.6, "custom_run", { eyes: "own", mouth: "flat", brows: "angry" });
  const hud = show("hud", `<div class=row><span id=lead>Reputation 100</span><span id=clock>0:${LONG}</span></div><div class=bar><i id=fill class=rep style="width:100%"></i></div><p id=cue></p>`); $("tags").hidden = false; $("tags").innerHTML = "";
  const spot = V3(0, 0, 0), seat = (x, h, z) => { spot.set(x, h, z).project(S.camera); return [(spot.x + 1) / 2 * innerWidth, (1 - spot.y) / 2 * innerHeight]; };
  const pop = (text, i, cls = "") => { if ($("tags").childElementCount > 7) return; const e = document.createElement("span"), [x, z] = R.HOLES[i], [a, b] = seat(x, 1, z); e.className = "tag pop " + cls; e.textContent = text; $("tags").append(e); const w = e.offsetWidth / 2 + 10; e.style.left = clamp(a, w, innerWidth - w) + "px"; e.style.top = clamp(b, 128, innerHeight - 90) + "px"; setTimeout(() => e.remove(), 1000); };
  let cueEnds = 0; const cue = (t, long = 1.3) => { cueEnds = sim.t + long; $("cue").textContent = t; };
  // ---- your finger, or the keys 1 to 9 from the top left
  const canvas = document.querySelector("canvas"), swing = { i: 4, t: 9, x: 0, side: -1 }; let live = false, turn = -.6, mood = 0, bad = 0, shake = 0, lastTick = 99, lastPop = -9;
  const strike = (i) => { if (!live || sim.over) return; const [x] = R.HOLES[i]; swing.side = x > .1 ? -1 : x < -.1 ? 1 : him.position.x > 0 ? 1 : -1; swing.i = i; swing.t = 0; swing.x = clamp(x + swing.side * .75, -1.05, 1.05); sim.hit(i); hear(); };
  const down = (e) => { let best = 0, d = 1e9; R.HOLES.forEach(([x, z], i) => { const h = sim.holes[i], [a, b] = seat(x, h ? .5 : .1, z), q = Math.hypot(e.clientX - a, (e.clientY - b) * .9) - (h ? 16 : 0); if (q < d) { d = q; best = i; } }); if (d < Math.max(130, innerWidth * .2)) strike(best); }, key = (e) => { if (/^[1-9]$/.test(e.key) && !e.repeat) strike(+e.key - 1); };
  canvas.addEventListener("pointerdown", down); addEventListener("keydown", key); const off = () => { canvas.removeEventListener("pointerdown", down); removeEventListener("keydown", key); };
  // ---- what happens
  const up = Array(9).fill(null), gone = (c) => { c.up.removeFromParent(); c.flat.removeFromParent(); c.busy = false; };
  const rise = (i, h) => { const all = cards.filter((c) => c.kind === h.kind && !c.busy), c = all[Math.floor(Math.random() * all.length)] ?? cards.find((q) => !q.busy); if (!c) return; if (up[i]) gone(up[i].c); c.busy = true; const [x, z] = R.HOLES[i], o = c.up; S.scene.add(o); o.visible = true; o.rotation.set(-.24, 0, (i % 3 - 1) * -.05); const s = h.small ? .86 : 1.06; o.scale.setScalar(s); o.position.set(x, -c.h * 1.4, z + .02); up[i] = { c, o, s, id: h.id, t: 0, x, z }; A.sfx.up(); };
  const burst = (x, z, good) => { const n = calm ? 4 : 7; for (let j = 0; j < n; j++) { const a = j / n * TAU, st = prop(R.star(.09 + .03 * (j % 2), good ? "#9fd8ff" : j % 2 ? "#ffd257" : "#ff9fc4"), x, .7, z + .45), s0 = st.scale.x; over(.42, (k) => { st.position.set(x + Math.cos(a) * (.25 + .55 * k), .7 + Math.sin(a) * (.2 + .4 * k), z + .45); st.rotation.z = a + k * 3; st.scale.setScalar(s0 * (1 - k * k) + .001); }).then(() => st.removeFromParent()); }
    for (let j = 0; j < 9; j++) { const p = prop(new T.Mesh(scrap, paperSkin), x, .5, z + .3), a = Math.random() * TAU, v = .5 + Math.random() * .7, r = Math.random() * 6; over(.8, (k) => { p.position.set(x + Math.cos(a) * v * k, .5 + k * 1.5 - k * k * 2, z + .3 + Math.sin(a) * .3 * k); p.rotation.set(r + k * 9, r + k * 6, r); }).then(() => p.removeFromParent()); } };
  const squash = (i, good) => { const u = up[i]; if (!u) return; up[i] = null; const { c, x, z, s } = u; c.up.removeFromParent(); const f = c.flat; S.scene.add(f); f.visible = true; f.position.set(x, .04, z + .02); f.rotation.set(-.24, 0, 0); burst(x, z, good); over(.42, (k) => { const q = k < .2 ? 1 - k * 5 * .62 : .38 + Math.sin(Math.min(1, (k - .2) * 3) * PI) * .1; f.scale.set(s * (1 + (1 - q) * .45), s * q, s); if (k > .7) f.position.y = .04 - (k - .7) * 2.2; }).then(() => { if (!up.some((w) => w?.c === c)) gone(c); }); };
  const hear = () => { for (const e of sim.said.splice(0)) { const i = e.i; if (e.what === "up") rise(i, sim.holes[i]); else if (e.what === "hit") { squash(i); A.sfx.squeak(); mood = 1; bad = 0; shake = Math.max(shake, .25); navigator.vibrate?.(12); pop(e.twin ? "It split!" : e.row % 5 === 0 ? `${e.row} in a row!` : e.more ? "SQUEAK! +2" : "SQUEAK!", i, e.twin || e.row % 5 === 0 ? "big love" : ""); }
    else if (e.what === "oops") { const c = up[i]?.c; squash(i, true); A.sfx.squeak(); if (c?.cry) A.sfx[c.cry](); else A.sfx.stuck(); bad = 1; mood = 0; shake = .6; navigator.vibrate?.([20, 40, 20]); pop(`${c?.shout ?? "Not that one!"} −8`, i, "big bad"); }
    else if (e.what === "missed" || e.what === "bye") { const u = up[i]; if (u) { up[i] = null; const from = u.o.position.y; over(.16, (k) => { u.o.position.y = from - k * 1.5; }).then(() => gone(u.c)); } if (e.what === "missed") { A.sfx.away(); bad = Math.max(bad, .6); if (e.more) cue("Missed one: two more!", 1.1); if (sim.t - lastPop > .5) { lastPop = sim.t; pop("−" + e.less, i, "bad"); } } }
    else if (e.what === "thud") A.sfx.thud(); } };
  const dir = V3(0, 0, 0), foot = V3(0, 0, 0), tip = V3(0, 0, 0), wait = V3(0, 0, 0), looks = {}, look = (f) => { const k = JSON.stringify(f); if (looks.f !== k) { looks.f = k; cast[HIM].face(f); } }, act = (m) => { if (looks.m !== m) { looks.m = m; cast[HIM].play(m, { fade: .12 }); } };
  him.rotation.x = -.36; him.scale.setScalar(1.12);
  always((dt) => {
    swing.t += dt; mood = Math.max(0, mood - dt); bad = Math.max(0, bad - dt); shake = Math.max(0, shake - dt * 2.6); if (live) { for (let left = dt; left > 1e-6 && !sim.over; left -= 1 / 60) sim.step(Math.min(left, 1 / 60)); hear(); }
    shot.look[0] = calm ? 0 : Math.sin(sim.t * 70) * .045 * shake; shot.look[1] = .42 + (calm ? 0 : Math.cos(sim.t * 61) * .035 * shake);
    up.forEach((u, i) => { if (!u) return; u.t += dt; const h = sim.holes[i], k = Math.min(1, u.t / .16), pops = k < 1 ? soft(k) * 1.08 : 1 + .08 * Math.max(0, 1 - (u.t - .16) / .14), left = h ? h.long - h.t : 1; u.o.position.y = .04 - (1 - pops) * u.c.h * u.s; u.o.rotation.z = (i % 3 - 1) * -.05 + Math.sin(u.t * (left < .45 ? 34 : 7)) * (left < .45 ? .07 : .035); });
    // Where he stands, and where the mallet is. Its handle grows to reach, because it's that kind of mallet.
    const gap = swing.x - him.position.x, go = gap * Math.min(1, dt * 13); him.position.x += go; const v = dt ? go / dt : 0; const face = mood > .55 || bad > 0 || !live ? .5 : 1.75; turn += (-swing.side * face - turn) * Math.min(1, dt * 12); him.rotation.y = turn; him.rotation.z = clamp(-v * .02, -.14, .14);
    foot.set(him.position.x + swing.side * -.36, .74, 2.78); const [hx, hz] = R.HOLES[swing.i], hit = swing.t < .07 ? soft(swing.t / .07) : swing.t < .2 ? 1 : 1 - soft(clamp((swing.t - .2) / .22, 0, 1));
    wait.set(clamp(him.position.x + swing.side * .62, -1.4, 1.4) + Math.sin(sim.t * 7) * .03, 1.3 + Math.abs(Math.sin(sim.t * 9)) * .04, 3.25); tip.set(hx, .52, hz + .12); tip.lerp(wait, 1 - hit); tip.y += Math.sin(hit * PI) * .5; dir.copy(tip).sub(foot); const long = Math.max(.5, dir.length()); mal.position.copy(foot); mal.quaternion.setFromUnitVectors(Y, dir.normalize()); stick.scale.y = long / 1.1; stick.position.y = long / 2; head.forEach((o) => { o.position.y = long + o.home; });
    mal.updateMatrixWorld(true); aim(HIM, "L", mal.localToWorld(V3(0, .22, 0))); aim(HIM, "R", mal.localToWorld(V3(0, .02, 0)));
    const low = sim.rep < 40; act(bad > .5 && sim.oops ? "custom_slip" : "custom_run"); look(bad > 0 ? { eyes: low ? "dizzy" : "wide", mouth: "o", brows: "worried" } : mood > 0 ? { eyes: "happy", mouth: "open", brows: "angry" } : low ? { eyes: "wide", mouth: "wavy", brows: "worried" } : { eyes: "own", mouth: "flat", brows: "angry" }); drops.set((100 - sim.rep) / 9);
    $("lead").textContent = "Reputation " + sim.rep; $("fill").style.width = sim.rep + "%"; $("fill").className = low ? "rep low" : "rep"; const left = Math.max(0, Math.ceil(LONG - sim.t)); $("clock").textContent = "0:" + String(left).padStart(2, "0"); $("clock").className = left <= LAST ? "hot" : ""; if (left <= LAST && left < lastTick) { lastTick = left; if (left) A.sfx.tick(1 - left / LAST); } if (cueEnds && sim.t > cueEnds) { cueEnds = 0; $("cue").textContent = ""; }
  });
  window.game = { sim, whack: true, strike }; $("white").className = ""; const hudOff = hud;
  try {
    await title(ctx, "You are now " + HIM, "Damage Control", coach ? 2 : 1.4); if (coach || !level) cue("Tap the scandals. Leave the nice news alone.", 5); live = true; while (!sim.over) await rest(ctx, .05, false); live = false;
    up.forEach((u, i) => { if (u) { up[i] = null; const f = u.o.position.y; over(.25, (k) => { u.o.position.y = f - k * 1.5; }).then(() => gone(u.c)); } }); mood = sim.rep >= GOOD_ENOUGH ? 9 : 0; swing.t = 9; $("clock").className = ""; $("cue").textContent = ""; void hudOff; void L; void lush; await rest(ctx, .35, false); off(); $("white").className = "on"; await rest(ctx, .1, false); for (const c of cards) gone(c);
    const done = F[sim.rep >= GOOD_ENOUGH ? "won" : "lost"](ctx, floor, [sim.rep >= 90 ? "The news has nothing left." : sim.rep >= 70 ? "Most people have moved on." : sim.rep >= GOOD_ENOUGH ? "It’s bad, but he’s still standing." : "Everybody has seen it. Even his board.", `Reputation ${sim.rep}`]); $("white").className = ""; await done;
  } finally { off(); for (const c of cards) gone(c); }
  return { rep: sim.rep, hits: sim.hits, missed: sim.missed, oops: sim.oops, best: sim.best };
}
