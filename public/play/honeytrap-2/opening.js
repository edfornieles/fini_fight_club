// Chapter 1, the drama: an empty street, a tape that blows itself up, and an invitation.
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
  // 1. The moon through the blossom, then down to the only one awake.
  await cut(ctx, () => { scene("street"); A.tune("alone"); A.hush(.9); at(HER, -.25, -9.6, .06, "custom_walk", CUTE, { speed: 1 }); move(HER, .05, -5.6, 4.9); steps(.4); sprig(-.95, 2.12, -.5, 1.05, -.1); fly([[0, [.35, .62, 1.7], [.3, 4.6, -9], 54], [.5, [.35, .62, 1.7], [.3, 4.5, -9], 54], [2.7, [.3, .55, .6], [.12, 1.55, -8], 48], [4.8, [.25, .52, -.6], [.1, 1.2, -6], 44]]); }, .5);
  await rest(ctx, 4.3);
  // 2. Beside her, humming, until something buzzes.
  scene("street"); at(HER, -.15, -9.2, .05, "custom_walk", CUTE, { speed: 1 }); move(HER, .1, -6.1, 3.1); steps(.36); blinks(CUTE, 1.7); hums(); fly([[0, [-1.65, .5, 3.0], [.34, .8, 0], 40], [3.4, [-1.05, .56, 2.7], [.26, .8, 0], 38]], { along: beside(HER) }); await rest(ctx, 2.75);
  A.sfx.buzz(); cast[HER].face({ eyes: "wide", mouth: "o", brows: "raised" }); cast[HER].play("custom_breathe"); turnTo(HER, .75, .3); await rest(ctx, .22, false); A.sfx.buzz(); await rest(ctx, .6);
  // 3. The chip shop, sold out again. She comes up to the sign, and so do we.
  scene("street"); at(HER, 1.98, -4.9, .2, "custom_walk", { eyes: "wide", mouth: "own", brows: "raised" }, { y: .1 }); move(HER, 2.3, -3.35, 1.05, soft).then(() => { if (!ctx.live) return; cast[HER].play("custom_breathe"); turnTo(HER, .05, .3); }); steps(.34); P.chipSign.set(true); fly([[0, [1.65, .46, 1.3], [2.2, 1.46, -3.2], 49], [1.5, [1.72, .48, .9], [2.24, 1.42, -3.2], 49], [2.3, [1.75, .5, .75], [2.26, 1.38, -3.2], 48], [3.4, [1.92, .58, .15], [2.32, 1.2, -3.3], 47]]); await rest(ctx, 1.25);
  flicker(); await rest(ctx, .85); A.sfx.tummy(); cast[HER].face({ eyes: "sad", mouth: "wavy", brows: "worried" }); const b = cast[HER].body; over(.8, (k) => { const q = Math.sin(k * 25) * .035 * (1 - k); b.scale.set(1 + q, 1 - q, 1 + q); }); await rest(ctx, 1.0);
  // Work to do. Off she goes, past us.
  cast[HER].face({ eyes: "own", mouth: "flat", brows: "angry" }); await rest(ctx, .3); cast[HER].play("custom_walk", { speed: 1.25 }); turnTo(HER, .12, .2); steps(.3); move(HER, 2.75, -.1, 1.6); await rest(ctx, .95); A.hush(.35);
}

/** The camera inside the wall, looking out through the hole. */
const inTheWall = () => { P.moss.g.visible = true; P.nookLight.set(true); fly([[0, [P.HOLE[0] + .06, .84, -1.3], [P.HOLE[0] - .05, .81, .4], 64], [6.5, [P.HOLE[0] - .02, .83, -1.24], [P.HOLE[0] - .02, .82, .4], 64]], { drift: .003 }); };
/** Wiggles a brick out with both paws. */
async function pullOut(ctx, b, tugs, toss) {
  const [x, y, z] = b.home, g = grip(HER, b, .2, 0, 0), body = cast[HER].body; over(.18, (k) => { g.k = k; }); await rest(ctx, .22, false);
  for (let i = 0; i < tugs; i++) { A.sfx.scrape(); over(.24, (k) => { const q = Math.sin(k * Math.PI); b.position.set(x + (i % 2 ? .012 : -.012) * q, y, z + .035 * (i + k)); b.rotation.set(0, (i % 2 ? .1 : -.1) * q, (i % 2 ? -.05 : .05) * q); body.rotation.x = q * .12; }); await rest(ctx, .28, false); }
  A.sfx.pop(); dust(x, y, z + .15, 6); over(.2, (k) => { b.position.set(x, y + .04 * k, z + .035 * tugs + .24 * k); body.rotation.x = .16 * Math.sin(k * Math.PI); }, soft); await rest(ctx, .24, false); g.stop(); body.rotation.x = 0;
  const s = b.position.clone(); over(.5, (k) => { b.position.set(s.x + toss * k, Math.max(.11, s.y + Math.sin(k * 2.2) * .28 - k * k * (s.y + .22)), s.z + .25 * k); b.rotation.set(k * 3.1, k * toss, 0); }).then(() => { b.position.y = .11; b.rotation.x = 0; if (ctx.live) { A.sfx.thud(); dust(b.position.x, .08, b.position.z, 5); } });
}
export async function drop(ctx) {
  // 1. One of these isn't like the others. She comes along the wall towards us.
  await cut(ctx, () => { scene("drop"); A.hush(.6); at(HER, -2.7, .3, 1.5, "custom_walk", CUTE, { speed: 1 }); move(HER, .06, -.12, 2.1); steps(.36); fly([[0, [2.6, .5, 2.7], [-.75, .95, -.3], 46], [2.3, [2.3, .55, 2.4], [.05, .8, -.4], 41], [4.2, [2.05, .6, 2.05], [.2, .78, -.5], 37]]); }, .2);
  await rest(ctx, 2.0); cast[HER].play("custom_breathe"); turnTo(HER, 2.05, .25); await rest(ctx, .4); const tap1 = new T.Vector3(...P.loose[1].home); tap1.x -= .3; tap1.z += .12; let k1 = 0; const st = always(() => aim(HER, "R", tap1, k1)); over(.15, (k) => { k1 = k; });
  for (const x of [-.32, -.1, .16]) { over(.12, (k) => { tap1.x += (P.loose[1].home[0] + x - tap1.x) * k; }); await rest(ctx, .2, false); A.sfx[x > 0 ? "lid" : "click"](); if (x > 0) { const b = P.loose[1]; over(.3, (k) => { b.rotation.z = Math.sin(k * 14) * .06 * (1 - k); }); cast[HER].face({ eyes: "wide", mouth: "o", brows: "raised" }); } await rest(ctx, .12, false); } st(); await rest(ctx, .3);
  // 2. Out it comes.
  scene("drop"); at(HER, -.06, -.3, 2.25, "custom_breathe", { eyes: "own", mouth: "flat", brows: "angry" }); fly([[0, [1.95, .55, 1.6], [.2, .74, -.5], 39], [2.6, [1.75, .6, 1.35], [.24, .76, -.55], 37]]); await rest(ctx, .15); await pullOut(ctx, P.loose[1], 3, -.55); cast[HER].face({ eyes: "stars", mouth: "open" }); await rest(ctx, .35);
  // 3. From inside the wall, where it's been waiting: one eye, then all of her.
  scene("drop"); inTheWall(); P.loose[1].visible = false; at(HER, .5, .34, PI, "custom_breathe", { eyes: "wide", mouth: "o", brows: "raised" }); await rest(ctx, .85); cast[HER].face({ eyes: "own", mouth: "flat", brows: "angry" }); await pullOut(ctx, P.loose[2], 2, .6); await rest(ctx, .1); await pullOut(ctx, P.loose[0], 2, -.3); A.sfx.honey(); move(HER, P.HOLE[0], .2, .4, soft); cast[HER].face({ eyes: "stars", mouth: "open", brows: "raised" }); over(.9, (k) => { P.moss.l.intensity = 1.5 + k * 1.6; }).then(() => {}); await rest(ctx, 1.25); P.moss.l.intensity = 1.5;
  // 4. What was behind them.
  scene("drop"); P.loose.forEach((b, i) => { b.position.set([-.05, -.35, 1.3][i], .11, [-.35, -.1, -.25][i]); b.rotation.set(0, i * .9 - .4, 0); }); at(HER, -.02, -.3, 2.0, "custom_breathe", { eyes: "stars", mouth: "own" }); lend(P.envelope, .74, .77, -1.02, .5, -.12, -.12, -.14); lend(P.tape, .5, .70, -.96, .44, -.05, .12, .06); fly([[0, [2.0, .92, 1.25], [.26, .74, -.65], 36], [2.6, [1.85, .9, 1.1], [.2, .74, -.6], 35]]); await rest(ctx, .5); const g = grip(HER, P.tape, .1, 0, 0); over(.25, (k) => { g.k = k; }); await rest(ctx, .3); A.sfx.pop(); over(.7, (k) => { P.tape.position.set(.5 - .06 * k, .70 - .1 * k, -.96 + .42 * k); P.tape.rotation.y = .12 + .5 * k; }, soft); await rest(ctx, 1.0);
  // 5. She presses play, out in the lane with the lamps behind her.
  const hold = (x = 0, z = .5, turn = 0) => { const s = Math.sin(turn), c = Math.cos(turn); lend(P.tape, x + s * .41, .485, z + c * .41, .56, -.2, .06 + turn, .03); const g = grip(HER, P.tape, .1); always((dt, t) => { P.tape.position.y = .485 + Math.sin(t * 2.4) * .006; }); return g; };
  scene("drop"); at(HER, 0, .5, .3, "custom_breathe", { ...COOL, brows: "raised" }); hold(0, .5, .3); fly([[0, [1.75, .5, 3.7], [-.02, .76, .5], 36], [2.4, [1.5, .52, 3.35], [.0, .72, .55], 34]]); A.hush(.22);
  await rest(ctx, .6); A.sfx.press(); over(.16, (k) => { P.tape.buttons[1].position.z = .06 - .018 * k; }); spin(); await rest(ctx, .5);
  // The little wheels go round while it talks.
  over(1.25, () => {}).then(() => { if (ctx.live && P.tape.visible) fly([[0, [.75, .78, 2.05], [.12, .44, .9], 29], [4.5, [.6, .72, 1.95], [.12, .44, .9], 27]], { drift: .004 }); });
  await say(ctx, "Tape", `${HER}. As you know, the ${CLAN} family is in a precarious position.`, { line: 0 });
  // The bad news, with the whole sleeping park behind her.
  scene("drop"); A.hush(.22); at(HER, 0, .5, -.5, "custom_breathe", { eyes: "own", mouth: "flat", brows: "worried" }); hold(0, .5, -.5); spin(); fly([[0, [-2.75, .6, 2.1], [-.05, .78, .5], 37], [5, [-2.45, .66, 1.95], [-.05, .78, .5], 34]]); await say(ctx, "Tape", "Without the next generation of chips, we will surely fall.", { line: 1 });
  // Him.
  scene("drop"); A.hush(.22); at(HER, 0, .5, 0, "custom_breathe", { eyes: "own", mouth: "flat" }); lend(P.photo, 0, .47, .98, .62, -.32, .06, .05); grip(HER, P.photo, .16, -.05); always((dt, t) => { P.photo.rotation.z = .05 + Math.sin(t * 1.4) * .02; }); fly([[0, [.2, .8, 2.35], [0, .43, .98], 27], [2.6, [.08, .74, 2.2], [0, .43, .98], 24]], { drift: .004 }); await say(ctx, "Tape", `Your target is ${HIM}.`, { line: 2 });
  // Her face as it sinks in.
  scene("drop"); A.hush(.22); at(HER, 0, .5, .25, "custom_breathe", { eyes: "wide", mouth: "o", brows: "raised" }); hold(0, .5, .25); cast[HER].glow(true, true); spin(); fly([[0, [1.2, .7, 3.05], [.02, .8, .5], 36], [3.2, [.9, .74, 2.65], [.01, .82, .5], 34]]); await say(ctx, "Tape", "Seduce him. Get his chips.", { line: 3 });
  // How small she is, under all that.
  scene("drop"); A.hush(.22); at(HER, .1, .5, .2, "custom_breathe", { eyes: "own", mouth: "flat", brows: "worried" }); hold(.1, .5, .2); spin(); sprig(1.5, 2.95, 2.6, 1.0, 2.9); fly([[0, [1.75, 1.7, 4.0], [-.1, 1.0, .2], 44], [3.2, [2.1, 2.3, 4.8], [-.15, 1.05, .1], 46]]); await say(ctx, "Tape", "Everything depends on you.", { line: 4 });
  // Uh-oh.
  scene("drop"); A.hush(.22); at(HER, 0, .5, .15, "custom_breathe", { eyes: "wide", mouth: "o", brows: "worried" }); hold(0, .5, .15); spin(); fly([[0, [1.0, .32, 3.0], [.0, .74, .55], 38], [2.6, [.75, .32, 2.65], [.0, .74, .55], 37]]); let shake = 0; const puff = prop(S.shine("235,230,245", .5, .1), 0, .6, .9); always((dt, t) => { shake += dt; const q = Math.min(1, shake * .6); P.tape.rotation.z = Math.sin(shake * 48) * .07 * q; P.tape.position.x = .061 + Math.sin(shake * 61) * .008 * q; puff.position.y = .6 + (shake * .5 % .4); puff.scale.setScalar(.12 + shake * .12); puff.material.opacity = q * .8; }); await say(ctx, "Tape", "This tape will now self-destruct.", { line: 5 });
  scene("drop"); A.hush(.22); A.sfx.boom(); $("white").className = "on"; over(.1, () => {}).then(() => { $("white").className = ""; L.puffOfWind(2.4); }); at(HER, -.12, .2, .25, "hugesurprise", { eyes: "wide", mouth: "o", brows: "worried" }, { once: true }); lend(P.tape, .42, .42, .9, .55, -.2, -.2, .25); lend(P.smoke, .42, .55, .93, .4); fly([[0, [1.0, .42, 3.5], [.06, .8, .4], 43], [2.2, [1.05, .55, 3.9], [.08, .92, .4], 44]], { drift: .03 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, v = .7 + (i * 7 % 5) * .16, s = prop(S.shine(i % 2 ? "255,214,120" : "255,150,90", 1, .12), .42, .5, .95); over(.7 + (i % 4) * .15, (k) => { s.position.set(.42 + Math.cos(a) * v * k, .55 + Math.sin(a) * v * k * .8 - k * k * .35, .95 + k * .1); s.material.opacity = 1 - k; }).then(() => s.removeFromParent()); }
  over(2.4, (k) => { P.smoke.scale.setScalar(.4 + k * .9); P.smoke.position.y = .5 + k * .35; for (const s of P.smoke.children) if (s.material.map) s.material.opacity = Math.max(0, .8 * (1 - k * 1.05)); P.tape.rotation.z = .25 + k * .5; P.tape.position.y = Math.max(.12, .42 - k * k * 2.2); }); await rest(ctx, 1.7);
  for (const s of P.smoke.children) s.material.opacity = 1;
  await invitation(ctx);
}
/** The envelope: she holds it, the seal snaps, the flap lifts, and the card floats up and turns to face you. */
async function invitation(ctx) {
  scene("drop"); A.hush(1); at(HER, 0, 0, 0, "custom_breathe", { eyes: "own", mouth: "flat", brows: "raised" }); const E = P.envelope, I = P.invite, Y = .41, Z = .46; lend(E, 0, Y, Z, .43, -.14, 0, 0); I.visible = false; const hold = grip(HER, E, .12, -.02); const c = cam([0, .76, .35], [-.34, .05, 1], 1.2); const sway = always((dt, t) => { E.rotation.z = Math.sin(t * 1.7) * .025; }); await rest(ctx, .75);
  A.sfx.lid(); over(.85, (k) => E.open(k)); await rest(ctx, .5); A.sfx.paper(); cast[HER].face({ eyes: "wide", mouth: "o", brows: "raised" });
  // Out of the pocket, still behind its front, then away round to her side, turning once to show itself.
  const S0 = .232, S1 = .56, TO = [.76, .84, .3]; I.visible = true; const glow = prop(S.shine("255,214,130", .5, .1), 0, Y + .06, Z - .04); sway(); E.rotation.z = 0; const lie = (k) => { I.position.set(0, Y + .24 * k, Z + .0005); I.scale.setScalar(S0); I.rotation.set(-.14, 0, 0); glow.scale.setScalar(.15 + k * .7); }; lie(0);
  over(.6, lie, soft); await rest(ctx, .65, false); A.sfx.glow(); const a = I.position.clone(); let trail = 0; const tr = always((dt) => { trail -= dt; if (trail > 0) return; trail = .045; const s = prop(S.shine("255,226,140", 1, .07), I.position.x + (Math.random() - .5) * .22, I.position.y + (Math.random() - .5) * .3, I.position.z - .02); over(.8, (k) => { s.position.y -= .003; s.material.opacity = 1 - k; }).then(() => s.removeFromParent()); });
  track(c, { look: [.27, .82, .3], from: [-.12, .05, 1], w: 1.98, tall: 1.9 }, 1.2); turnTo(HER, .42, 1.0); over(1.25, (k) => { const q = 1 - k; I.position.set(q * q * a.x + 2 * q * k * .62 + k * k * TO[0], q * q * a.y + 2 * q * k * .52 + k * k * TO[1], q * q * a.z + 2 * q * k * .72 + k * k * TO[2]); I.scale.setScalar(S0 + (S1 - S0) * k); I.rotation.set(-.14 * q, k * PI * 2 - .12 * k, Math.sin(k * PI) * -.22); glow.position.copy(I.position); glow.position.z -= .06; glow.scale.setScalar(.7 + k * .7); glow.material.opacity = 1 - k * .55; }, soft);
  await rest(ctx, .5, false); hold.stop(); over(.4, (k) => { E.position.y = Y - .7 * k * k; E.rotation.x = -.14 - .6 * k; }).then(() => { E.visible = false; }); cast[HER].face({ eyes: "stars", mouth: "own", brows: "raised" }); await rest(ctx, .85, false); tr();
  // It hangs beside her while she reads it, one paw up to it.
  let reach = 0; over(.35, (k) => { reach = k; }, soft); always((dt, t) => { I.position.y = TO[1] + Math.sin(t * 1.9) * .014; I.rotation.set(0, -.12 + Math.sin(t * 1.2) * .05, Math.sin(t * 1.5) * .02); glow.position.y = I.position.y; aim(HER, "L", new T.Vector3(I.position.x - .27, I.position.y - .2, I.position.z + .05), reach); });
  track(c, { look: [.27, .83, .3], w: 1.88, tall: 1.8 }, 2.2); await rest(ctx, 2.1);
  turnTo(HER, .06, .3); cast[HER].face({ eyes: "own", mouth: "own", brows: "angry" }); await rest(ctx, .7); cast[HER].face({ eyes: "wink", mouth: "grin" }); A.sfx.key(); await rest(ctx, 1.1);
}
const snaps = (list) => { let next = .1, i = 0; always((dt) => { next -= dt; if (next > 0) return; next = .18 + Math.random() * .42; const [x, y, z, s] = list[i++ % list.length], f = prop(Q.flash(s), x, y, z), l = f.material; A.sfx.snap(); over(.2, (k) => { l.opacity = 1 - k; }).then(() => f.removeFromParent()); }); };
const camera = (n, d, dz = .02, y = .95, s = 1) => { const p = cast[n].body.position; prop(Q.snapper(), p.x + d * .47, y, p.z + dz, s, 0, d * 1.5); };
export async function arrive(ctx) {
  await cut(ctx, () => {
    scene("gate"); A.tune("waltz"); A.hush(.55); at(HER, 0, 2.9, PI, "custom_walk", COOL, { speed: .9 }); move(HER, 0, .5, 5.2); at("Guard", -.95, -2.05, .3); at("Guard2", .95, -2.05, -.3); at("Fandancer", .2, -.1, PI + .1, "custom_walk"); move("Fandancer", .1, -2.6, 5); at("Contessa", -.45, 1.1, PI - .1, "custom_walk"); move("Contessa", -.3, -1.5, 5); at("Snap", -1.75, 1.2, 1.5, "custom_peer"); at("Snap2", 1.75, 1.7, -1.6, "custom_peer"); at("Humphrey", -2.9, 2.9, .9, "dojo_bow"); at("Velour", 2.3, .2, -1.9, "wave");
    camera("Snap", 1); camera("Snap2", -1); snaps([[-1.2, 1.15, 1.6, 1.7], [1.15, 1.3, 2.1, 1.4], [-1.9, 1.5, .2, 1], [2.1, 1.4, .4, 1.1]]); sprig(-1.0, 3.95, 6.0, .9, -.05); fly([[0, [.7, 2.7, 9.0], [.3, 4.6, -3], 56], [.4, [.7, 2.7, 9.0], [.3, 4.5, -3], 56], [2.6, [.5, 2.75, 7.4], [.1, 1.9, -2.4], 50], [4.4, [.4, 2.6, 6.3], [.05, 1.35, -2.0], 48]]);
  }, .3);
  await rest(ctx, 3.7); scene("gate"); snaps([[-1.6, 1.5, 1.2, 1.3], [1.7, 1.6, 1.3, 1.2], [-1.1, 1.9, .6, 1]]);
  at(HER, 0, .5, .05, "custom_walk", { eyes: "happy", mouth: "own" }, { speed: .75 }); move(HER, 0, 1.35, 2.8); at("Snap", -1.2, 1.45, 1.9, "custom_peer"); at("Snap2", 1.25, 1.4, -1.95, "custom_peer"); at("Mirrorball", -1.5, .2, .6, "custom_applaud"); at("Monocle", 1.55, .1, -.6, "wave", { eyes: "stars", mouth: "open" }); at("Baron", -.75, -1.6, .2, "custom_nod"); at("Velour", .8, -1.1, -.2, "custom_applaud"); S.put("Fandancer"); S.put("Contessa"); S.put("Humphrey"); camera("Snap", 1, .17, .82, 1.2); camera("Snap2", -1, .18, .82, 1.2);
  track(cam([0, 1.05, .6], [0, .09, 1], 3), { look: [0, 1.05, 1.1], w: 2.6 }, 2.8); await rest(ctx, 2.6);
  await door(ctx);
}
/** The door: the doorman has the list in both paws, she shows her invitation, and her name is on it. */
const LIST = [["Fandancer", 1], ["Montague", 1], [HER, 0], ["Mirrorball", 0], ["Mortimer", 0]];
async function door(ctx) {
  let shown; const wide = (list, up) => {
    scene("gate"); snaps([[-1.9, 1.9, 1.6, 1], [2, 1.7, 1.4, 1]]); at(HER, .6, -.86, -1.0, "custom_breathe", COOL); at("Baron", -.54, -1.2, .8, "custom_breathe", { ...COOL, brows: "raised" }); at("Guard", -1.3, -2, .5, "custom_breathe", { ...COOL, brows: "angry" }); at("Guard2", 1.05, -2.1, -.35, "custom_breathe", { ...COOL, brows: "angry" });
    const board = prop(list, -.27, .5, -.9, .9, 0, 0, 0); board.rotation.order = "YXZ"; board.rotation.set(-.75, .8 + PI, 0); grip("Baron", board, .15, -.02); up ? fly([[0, [-.8, .58, 2.7], [.05, .84, -1.1], 41], [2, [-.7, .6, 2.5], [.05, .84, -1.1], 40]]) : fly([[0, [.55, .58, 2.75], [.08, .86, -1.1], 42], [3, [.4, .6, 2.6], [.08, .85, -1.1], 41]]); held(up);
  };
  // Her card sits in her paw, wherever the paw goes.
  const held = (k0) => { const g = { k: k0 }, I = P.invite, to = new T.Vector3(); always((dt, t) => { const p = cast[HER].body.position; aim(HER, "L", to.set(p.x - .42, .2 + .42 * g.k, p.z + .34), 1); cast[HER].bone("Hand_L").getWorldPosition(to); lend(I, to.x - .10, to.y + .06, to.z + .03, .3, -.06, -.1, .08 + Math.sin(t * 2) * .02); I.visible = g.k > .02; }); shown = g; };
  wide(Q.clipboard(LIST), 0); await say(ctx, "Doorman", "Name?"); cast[HER].face({ eyes: "wink", mouth: "own" }); A.sfx.paper(); over(.35, (k) => { shown.k = k; }, soft); await say(ctx, HER, `${HER}.`);
  // The list, close enough to read. There she is.
  scene("gate"); at("Baron", 0, -1.2, 0, "custom_breathe", COOL); const b = prop(Q.clipboard(LIST), 0, .62, -.72, 1, -.12, 0, .02); grip("Baron", b, .17, -.04); cam([0, .60, -.7], [.03, .10, 1], .40, { tall: .52 }); await rest(ctx, .55); A.sfx.click(); over(.38, (k) => b.tick(2, k)); await rest(ctx, 1.15);
  const done = LIST.map(([n, d], i) => [n, d || i === 2]); wide(Q.clipboard(done), 1); cast[HER].face({ eyes: "happy", mouth: "own" }); cast.Baron.face({ eyes: "happy", mouth: "grin" }); await say(ctx, "Doorman", "Enjoy your evening.");
}
/** The guests as they stand when the game begins, so the two join up without a cut. */
export const START = [["Fandancer", -1.15, -.55], ["Montague", 1.15, -.5], ["Mirrorball", -.75, .2], ["Mortimer", .8, .25], ["Monocle", -1.5, .82], ["Contessa", 1.45, .88], ["Velour", .2, .9]];
export const faceHim = (x, z, bx = 0, bz = -1.5) => Math.atan2(bx - x, bz - z);
export async function sees(ctx) {
  // In through the doors, out of the moonlight.
  await cut(ctx, () => { scene("party"); P.party.turn(true); A.hush(1); at(HER, 0, -3.9, 0, "custom_walk", { eyes: "wide", mouth: "own", brows: "raised" }, { speed: .95 }); move(HER, .05, -1.5, 2.7); at("Topper", -1.75, -2.6, 1.3, "custom_nod"); at("Mirrorball", 1.35, -1.7, -1.1, "custom_applaud"); fly([[0, [-.55, .5, 1.6], [.05, 1.45, -3.4], 50], [2.7, [-.4, .58, 1.1], [.05, 1.0, -1.7], 44]]); });
  await rest(ctx, 2.3);
  // What she sees.
  scene("party"); for (const [n, x, z] of START) at(n, x * 1.25, z, faceHim(x, z), n === "Velour" ? "wave" : "custom_breathe"); at(HIM, 0, -1.5, .1, "custom_applaud", HIS); at("Fandancer", -1.05, -1.65, 1, "custom_applaud", HAPPY); at("Montague", 1.15, -1.6, -1, "custom_nod"); S.put("Velour"); fly([[0, [.5, .95, 3.6], [.05, 1.95, -2.2], 50], [2.0, [.2, .9, 2.2], [0, 1.15, -1.5], 44], [3.6, [.1, .88, 1.5], [0, 1.0, -1.5], 40]]);
  await rest(ctx, 3.1);
  // Everything slows down.
  A.hush(.18); $("tint").className = "love"; S.pace.v = .16; at("Fandancer", -1.3, -2.0, .9, "custom_applaud", HAPPY); at(HIM, 0, -1.4, .2, "custom_applaud", HIS); cast[HIM].update(3); cast[HIM].body.rotation.x = -.08;
  for (const n of ["Mirrorball", "Mortimer", "Contessa", "Monocle"]) S.put(n); const halo = prop(S.shine("255,206,130", .75, 2.6), 0, 1.05, -2.0); for (let i = 0; i < 16; i++) { const o = prop(S.shine(["255,220,140", "255,170,200", "255,240,210"][i % 3], .5, .08 + Math.random() * .2), (Math.random() - .5) * 2.4, .3 + Math.random() * 2, -2.1 - Math.random() * .8); const v = .1 + Math.random() * .1; always((dt, t) => { o.position.y += v * dt * .5; o.position.x += Math.sin(t + v * 90) * dt * .04; }); }
  always((dt, t) => { halo.scale.setScalar(2.6 + Math.sin(t * 2) * .15); }); L.puffOfWind(2.2); sprig(-.72, 1.62, .1, .55, -.15); fly([[0, [.6, .55, 1.75], [.0, .92, -1.4], 39], [3.6, [.35, .6, 1.4], [0, .92, -1.4], 36]], { drift: .006 }); let beat = 0; const heart = always((dt) => { beat -= dt; if (beat <= 0) { beat = 1; A.sfx.heart(); } });
  await rest(ctx, 3.4);
  S.put("Montague"); S.put("Fandancer"); S.put(HIM); P.near.visible = false; P.party.turn(true); at(HER, 0, -1.5, 0, "custom_breathe", { eyes: "wide", mouth: "o" }); cast[HER].glow(true, true); at("Mirrorball", 1.5, -2.5, -1.3, "custom_walk"); move("Mirrorball", -1.2, -2.6, 7); fly([[0, [-.55, .7, 1.5], [.02, .84, -1.5], 37], [1.9, [-.35, .76, 1.15], [.01, .85, -1.5], 35], [2.95, [-.2, .9, -.3], [-.155, .91, -1.5], 14]], { drift: .004 });
  await rest(ctx, 1.9); cast[HER].face({ eyes: "own", mouth: "own", brows: "angry" }); heart(); await rest(ctx, .95, false); $("white").className = "on";
}
