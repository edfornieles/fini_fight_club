// Chapter 1, the drama, about 20 seconds: an empty street, her orders on a tape, and her entrance at the party. The first version ran 79 seconds: half the players left before the first game (30 December).
import * as S from "./stage.js";
import * as P from "./sets.js";
import * as Q from "./sets2.js";
import * as A from "./sound.js";
import * as L from "./lush.js";
import { SPY as HER, BOSS as HIM, CLAN } from "./names.js";
import { $, cast, T, at, turnTo, move, cam, track, over, always, soft, prop, lend, rest, say, quiet, cut, flash, clear, FAST, aim, grip } from "./direct.js";
const PI = Math.PI, COOL = { eyes: "own", mouth: "flat" }, HAPPY = { eyes: "happy", mouth: "open" }, HIS = { eyes: "own", mouth: "open" };
export const tidy = () => { for (const o of [P.tape, P.smoke, P.envelope, P.invite, P.gaze, P.photo, P.near]) o.visible = false; P.tape.buttons[1].position.z = .06; P.tape.rotation.set(0, 0, 0); P.bricksHome(); P.nookLight.set(false); P.envelope.shut(); P.chipSign.set(true); };
const scene = (place) => { clear(); tidy(); P.place(place); };
const spin = () => always((dt) => { for (const w of P.tape.wheels) w.rotation.y += dt * 5; });
const CUTE = { eyes: "own", mouth: "own" };
/** Little feet: a tap for every step. */
const steps = (secs = .36) => { let t = .1; return always((dt) => { t -= dt; if (t <= 0) { t = secs; A.sfx.step(); } }); };
const blinks = (face, every = 2.1) => { let t = .9; return always((dt) => { const was = t; t -= dt; if (was > .12 && t <= .12) cast[HER].face({ ...face, eyes: "closed" }); if (t <= 0) { t = every; cast[HER].face(face); } }); };
/** Music notes, when somebody hums. */
const noteArt = (t) => new T.SpriteMaterial({ transparent: true, depthWrite: false, map: S.paper(96, 96, (c) => { c.font = "700 84px Georgia,serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 9; c.strokeStyle = "#2a1540"; c.strokeText(t, 48, 50); c.fillStyle = "#ffe08a"; c.fillText(t, 48, 50); }) }); let notes = null;
const hums = () => { notes ??= ["\u266A", "\u266B"].map(noteArt); const TUNE = [72, 76, 79, 77, 76, 72, 74, 76]; let t = .2, i = 0; return always((dt) => { t -= dt; if (t > 0) return; t = [.34, .34, .5][i % 3]; A.sfx.hum(TUNE[i % 8]); const b = cast[HER].body.position, side = i % 2 ? .1 : -.02, n = prop(new T.Sprite(notes[i++ % 2].clone()), b.x + .42, 1.05, b.z + .2, .16); over(1.3, (k) => { n.position.set(b.x + .42 + side + Math.sin(k * 5) * .07, 1.05 + k * .55, b.z + .2); n.material.opacity = 1 - k * k; }).then(() => n.removeFromParent()); }); };
const flicker = () => { let t = .5, n = 0; return always((dt) => { t -= dt; if (t > 0) return; const off = n++ % 2 === 0; P.chipSign.set(!off); if (off) A.sfx.buzz(); t = off ? .09 + Math.random() * .08 : n % 6 === 0 ? 1.1 : .12 + Math.random() * .3; }); };
export const dust = (x, y, z, n = 7) => { for (let i = 0; i < n; i++) { const p = prop(S.shine("225,190,215", .55, .2), x, y, z), a = i / n * 6.28, v = .16 + Math.random() * .16; over(.7, (k) => { p.position.set(x + Math.cos(a) * k * v, y + Math.abs(Math.sin(a)) * k * v * .8 + k * .05, z + Math.sin(a) * k * v * .5); p.scale.setScalar(.16 + k * .26); p.material.opacity = .85 * (1 - k); }).then(() => p.removeFromParent()); } };

/** A camera on rails, with a wide lens: keys are [seconds, where it stands, what it looks at, how wide in degrees]. with() moves the whole rig along beside somebody. */
export const fly = (keys, { along, drift = .012 } = {}) => { let t = 0; const v = (a) => new T.Vector3(...a), K = keys.map(([s, p, l, f]) => [s, v(p), v(l), f]), P0 = new T.Vector3(), L0 = new T.Vector3(); S.lens.fn = (c, dt, W, H) => { t += dt; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const A0 = K[i], B0 = K[Math.min(i + 1, K.length - 1)], k = soft(Math.min(1, Math.max(0, (t - A0[0]) / Math.max(.001, B0[0] - A0[0])))); P0.copy(A0[1]).lerp(B0[1], k); L0.copy(A0[2]).lerp(B0[2], k); if (along) { const o = along(); P0.add(o); L0.add(o); } P0.x += Math.sin(t * .9) * drift; P0.y += Math.sin(t * 1.3 + 1) * drift * .7; c.aspect = W / H; c.fov = A0[3] + (B0[3] - A0[3]) * k; c.position.copy(P0); c.lookAt(L0); }; };
const beside = (n) => () => { const p = cast[n].body.position; return new T.Vector3(p.x, 0, p.z); };
const sprig = (x, y, z, s = 1, rz = 0, ry = 0) => lend(P.near, x, y, z, s, 0, ry, rz);
const look = (x, y, z) => { const b = cast[HER].body.position; return Math.atan2(x - b.x, z - b.z); };

/** The film opens: an empty street, very late, and somebody small walking down the middle of it. */
export async function street(ctx) {
  scene("street"); A.tune("alone"); A.hush(.9); at(HER, -.2, -8.2, .06, "custom_walk", CUTE, { speed: 1 }); move(HER, .05, -5.4, 2.9); steps(.38); sprig(-.95, 2.12, -.5, 1.05, -.1); fly([[0, [.35, .62, 1.0], [.25, 3.1, -9], 53], [1.5, [.3, .55, .1], [.12, 1.45, -7.4], 47], [2.8, [.25, .52, -.9], [.08, 1.15, -6], 42]]); $("black").style.transitionDuration = ".25s"; $("black").className = "off";
  await rest(ctx, 2.35); A.hush(.35);
}

/** Her orders. Who, what for, and then it blows itself up. */
export async function drop(ctx) {
  const hold = (x = 0, z = .5, turn = 0) => { const s = Math.sin(turn), c = Math.cos(turn); lend(P.tape, x + s * .41, .485, z + c * .41, .56, -.2, .06 + turn, .03); const g = grip(HER, P.tape, .1); always((dt, t) => { P.tape.position.y = .485 + Math.sin(t * 2.4) * .006; }); return g; };
  scene("drop"); A.hush(.22); A.sfx.press(); at(HER, 0, .5, 0, "custom_breathe", { eyes: "own", mouth: "flat" }); lend(P.photo, 0, .47, .98, .62, -.32, .06, .05); grip(HER, P.photo, .16, -.05); always((dt, t) => { P.photo.rotation.z = .05 + Math.sin(t * 1.4) * .02; }); fly([[0, [.2, .8, 2.35], [0, .43, .98], 27], [2.3, [.08, .74, 2.2], [0, .43, .98], 24]], { drift: .004 }); await say(ctx, "Tape", `Your target is ${HIM}.`, { line: 2 });
  scene("drop"); A.hush(.22); at(HER, 0, .5, .25, "custom_breathe", { eyes: "wide", mouth: "o", brows: "raised" }); hold(0, .5, .25); cast[HER].glow(true, true); spin(); fly([[0, [1.2, .7, 3.05], [.02, .78, .5], 36], [2.8, [.9, .74, 2.65], [.01, .8, .5], 34]]); await say(ctx, "Tape", "Seduce him. Get his chips.", { line: 3 });
  scene("drop"); A.hush(.22); A.sfx.boom(); $("white").className = "on"; over(.1, () => {}).then(() => { $("white").className = ""; L.puffOfWind(2.4); }); at(HER, -.12, .2, .25, "hugesurprise", { eyes: "wide", mouth: "o", brows: "worried" }, { once: true }); lend(P.tape, .42, .42, .9, .55, -.2, -.2, .25); lend(P.smoke, .42, .55, .93, .4); fly([[0, [1.0, .42, 3.5], [.06, .8, .4], 43], [1.3, [1.05, .5, 3.75], [.08, .9, .4], 44]], { drift: .03 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, v = .7 + (i * 7 % 5) * .16, s = prop(S.shine(i % 2 ? "255,214,120" : "255,150,90", 1, .12), .42, .5, .95); over(.7 + (i % 4) * .15, (k) => { s.position.set(.42 + Math.cos(a) * v * k, .55 + Math.sin(a) * v * k * .8 - k * k * .35, .95 + k * .1); s.material.opacity = 1 - k; }).then(() => s.removeFromParent()); }
  over(1.6, (k) => { P.smoke.scale.setScalar(.4 + k * .8); P.smoke.position.y = .5 + k * .3; for (const s of P.smoke.children) if (s.material.map) s.material.opacity = Math.max(0, .8 * (1 - k)); P.tape.rotation.z = .25 + k * .5; P.tape.position.y = Math.max(.12, .42 - k * k * 1.6); }); await rest(ctx, 1.1);
  for (const s of P.smoke.children) s.material.opacity = 1;
}
const snaps = (list) => { let next = .1, i = 0; always((dt) => { next -= dt; if (next > 0) return; next = .18 + Math.random() * .42; const [x, y, z, s] = list[i++ % list.length], f = prop(Q.flash(s), x, y, z), l = f.material; A.sfx.snap(); over(.2, (k) => { l.opacity = 1 - k; }).then(() => f.removeFromParent()); }); };
const camera = (n, d, dz = .02, y = .95, s = 1) => { const p = cast[n].body.position; prop(Q.snapper(), p.x + d * .47, y, p.z + dz, s, 0, d * 1.5); };
export async function arrive(ctx) {
  await cut(ctx, () => {
    scene("gate"); A.tune("waltz"); A.hush(.6); at(HER, 0, 2.5, PI, "custom_walk", COOL, { speed: 1 }); move(HER, 0, .9, 3.0); at("Guard", -.95, -2.05, .3); at("Guard2", .95, -2.05, -.3); at("Fandancer", .2, -.1, PI + .1, "custom_walk"); move("Fandancer", .1, -2.6, 5); at("Contessa", -.45, 1.1, PI - .1, "custom_walk"); move("Contessa", -.3, -1.5, 5); at("Snap", -1.75, 1.2, 1.5, "custom_peer"); at("Snap2", 1.75, 1.7, -1.6, "custom_peer"); at("Humphrey", -2.9, 2.9, .9, "dojo_bow"); at("Velour", 2.3, .2, -1.9, "wave");
    camera("Snap", 1); camera("Snap2", -1); snaps([[-1.2, 1.15, 1.6, 1.7], [1.15, 1.3, 2.1, 1.4], [-1.9, 1.5, .2, 1], [2.1, 1.4, .4, 1.1]]); sprig(-1.0, 3.95, 6.0, .9, -.05); fly([[0, [.65, 2.7, 8.4], [.25, 3.7, -3], 55], [1.7, [.5, 2.75, 7.0], [.1, 1.8, -2.4], 50], [2.8, [.4, 2.6, 6.2], [.05, 1.4, -2.0], 48]]);
  }, .15);
  await rest(ctx, 2.3); scene("gate"); snaps([[-1.6, 1.5, 1.2, 1.3], [1.7, 1.6, 1.3, 1.2], [-1.1, 1.9, .6, 1]]);
  at(HER, 0, .5, .05, "custom_walk", { eyes: "happy", mouth: "own" }, { speed: .75 }); move(HER, 0, 1.35, 2.8); at("Snap", -1.2, 1.45, 1.9, "custom_peer"); at("Snap2", 1.25, 1.4, -1.95, "custom_peer"); at("Mirrorball", -1.5, .2, .6, "custom_applaud"); at("Monocle", 1.55, .1, -.6, "wave", { eyes: "stars", mouth: "open" }); at("Baron", -.75, -1.6, .2, "custom_nod"); at("Velour", .8, -1.1, -.2, "custom_applaud"); S.put("Fandancer"); S.put("Contessa"); S.put("Humphrey"); camera("Snap", 1, .17, .82, 1.2); camera("Snap2", -1, .18, .82, 1.2);
  track(cam([0, 1.05, .6], [0, .09, 1], 3), { look: [0, 1.05, 1.1], w: 2.6 }, 2); await rest(ctx, 1.8);
  await door(ctx);
}
/** The door: the doorman has the list in both paws, she shows her invitation, and her name is on it. */
const LIST = [["Fandancer", 1], ["Montague", 1], [HER, 0], ["Mirrorball", 0], ["Mortimer", 0]];
async function door(ctx) {
  let shown; const wide = (list) => {
    scene("gate"); snaps([[-1.9, 1.9, 1.6, 1], [2, 1.7, 1.4, 1]]); at(HER, .6, -.86, -1.0, "custom_breathe", COOL); at("Baron", -.54, -1.2, .8, "custom_breathe", { ...COOL, brows: "raised" }); at("Guard", -1.3, -2, .5, "custom_breathe", { ...COOL, brows: "angry" }); at("Guard2", 1.05, -2.1, -.35, "custom_breathe", { ...COOL, brows: "angry" });
    const board = prop(list, -.27, .5, -.9, .9, 0, 0, 0); board.rotation.order = "YXZ"; board.rotation.set(-.75, .8 + PI, 0); grip("Baron", board, .15, -.02); fly([[0, [.55, .58, 2.75], [.08, .86, -1.1], 42], [3, [.4, .6, 2.6], [.08, .85, -1.1], 41]]); held(0);
  };
  // Her card sits in her paw, wherever the paw goes.
  const held = (k0) => { const g = { k: k0 }, I = P.invite, to = new T.Vector3(); always((dt, t) => { const p = cast[HER].body.position; aim(HER, "L", to.set(p.x - .42, .2 + .42 * g.k, p.z + .34), 1); cast[HER].bone("Hand_L").getWorldPosition(to); lend(I, to.x - .10, to.y + .06, to.z + .03, .3, -.06, -.1, .08 + Math.sin(t * 2) * .02); I.visible = g.k > .02; }); shown = g; };
  wide(Q.clipboard(LIST)); await say(ctx, "Doorman", "Name?"); cast[HER].face({ eyes: "wink", mouth: "own" }); A.sfx.paper(); over(.35, (k) => { shown.k = k; }, soft); await say(ctx, HER, `${HER}.`);
  // The list, close enough to read. There she is.
  scene("gate"); at("Baron", 0, -1.2, 0, "custom_breathe", COOL); const b = prop(Q.clipboard(LIST), 0, .62, -.72, 1, -.12, 0, .02); grip("Baron", b, .17, -.04); cam([0, .60, -.7], [.03, .10, 1], .40, { tall: .52 }); await rest(ctx, .4); A.sfx.click(); over(.3, (k) => b.tick(2, k)); await rest(ctx, .85);
}
/** The guests as they stand when the game begins, so the two join up without a cut. */
export const START = [["Fandancer", -1.15, -.55], ["Montague", 1.15, -.5], ["Mirrorball", -.75, .2], ["Mortimer", .8, .25], ["Monocle", -1.5, .82], ["Contessa", 1.45, .88], ["Velour", .2, .9]];
export const faceHim = (x, z, bx = 0, bz = -1.5) => Math.atan2(bx - x, bz - z);
export async function sees(ctx) {
  // In through the doors, out of the moonlight.
  await cut(ctx, () => { scene("party"); P.party.turn(true); A.hush(1); at(HER, 0, -3.9, 0, "custom_walk", { eyes: "wide", mouth: "own", brows: "raised" }, { speed: .95 }); move(HER, .05, -1.5, 2.7); at("Topper", -1.75, -2.6, 1.3, "custom_nod"); at("Mirrorball", 1.35, -1.7, -1.1, "custom_applaud"); fly([[0, [-.55, .5, 1.6], [.05, 1.45, -3.4], 50], [1.9, [-.42, .57, 1.2], [.05, 1.05, -1.9], 45]]); }, .12);
  await rest(ctx, 1.6);
  // What she sees. Everything slows down.
  scene("party");   A.hush(.18); $("tint").className = "love"; S.pace.v = .16; at("Fandancer", -1.3, -2.0, .9, "custom_applaud", HAPPY); at(HIM, 0, -1.4, .2, "custom_applaud", HIS); cast[HIM].update(3); cast[HIM].body.rotation.x = -.08;
  const halo = prop(S.shine("255,206,130", .75, 2.6), 0, 1.05, -2.0); for (let i = 0; i < 16; i++) { const o = prop(S.shine(["255,220,140", "255,170,200", "255,240,210"][i % 3], .5, .08 + Math.random() * .2), (Math.random() - .5) * 2.4, .3 + Math.random() * 2, -2.1 - Math.random() * .8); const v = .1 + Math.random() * .1; always((dt, t) => { o.position.y += v * dt * .5; o.position.x += Math.sin(t + v * 90) * dt * .04; }); }
  always((dt, t) => { halo.scale.setScalar(2.6 + Math.sin(t * 2) * .15); }); L.puffOfWind(2.2); sprig(-.72, 1.62, .1, .55, -.15); fly([[0, [.6, .55, 1.75], [.0, .92, -1.4], 39], [2.6, [.38, .6, 1.45], [0, .92, -1.4], 36]], { drift: .006 }); let beat = 0; const heart = always((dt) => { beat -= dt; if (beat <= 0) { beat = 1; A.sfx.heart(); } });
  await rest(ctx, 2.3);
  S.put("Montague"); S.put("Fandancer"); S.put(HIM); P.near.visible = false; P.party.turn(true); at(HER, 0, -1.5, 0, "custom_breathe", { eyes: "wide", mouth: "o" }); cast[HER].glow(true, true); at("Mirrorball", 1.5, -2.5, -1.3, "custom_walk"); move("Mirrorball", -1.2, -2.6, 7); fly([[0, [-.55, .7, 1.5], [.02, .84, -1.5], 37], [1.1, [-.38, .75, 1.2], [.01, .85, -1.5], 35], [2.1, [-.2, .9, -.3], [-.155, .91, -1.5], 14]], { drift: .004 });
  await rest(ctx, 1.1); cast[HER].face({ eyes: "own", mouth: "own", brows: "angry" }); heart(); await rest(ctx, .9, false); $("white").className = "on";
}
