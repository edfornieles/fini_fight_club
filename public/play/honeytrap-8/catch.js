// Catch His Eye, seen through her eyes. The rules are in crowd.js; this draws them and listens to your hands.
import * as S from "./stage.js";
import * as P from "./sets.js";
import * as Q from "./sets2.js";
import * as A from "./sound.js";
import { person } from "./finiboo.js";
import * as L from "./lush.js";
import { lush } from "./paint.js";
import { Crowd, LONG, LAST, YOU_Z, EDGE, HALF } from "./crowd.js";
import { SPY as HER, BOSS as HIM } from "./names.js";
import { $, cast, T, at, turnTo, move, cam, track, over, always, soft, prop, rest, say, quiet, clear, show, pressed } from "./direct.js";
import { START, tidy } from "./opening.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = Math.PI / 180;
const HAPPY = { eyes: "happy", mouth: "open" }, HIS = { eyes: "own", mouth: "open" }; // his eyes stay open, so you can always see where he's looking
/** One of her own arms, taken off the real Aliboo, lying along z from the shoulder so it can reach for things. */
const armShape = {};
async function herArm(d) {
  const side = d < 0 ? "L" : "R", flip = d < 0 ? "R" : "L"; // seen from behind her eyes, left is left
  const kept = armShape[side] ??= await (async () => {
    const g = (await person("spy")).scene; g.updateMatrixWorld(true); let m; g.traverse((o) => { if (o.isSkinnedMesh && o.material.name !== "faceMesh") m = o; }); const names = m.skeleton.bones.map((b) => b.name), G = m.geometry, A1 = G.attributes, ids = ["UpperArm_", "ForeArm_", "Hand_"].map((n) => names.indexOf("Fin_Bone_" + n + flip)), n = A1.position.count, w = new Float32Array(n); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (ids.includes(A1.skinIndex.getComponent(i, k))) w[i] += A1.skinWeight.getComponent(i, k);
    const at = (q) => g.getObjectByName("Fin_Bone_" + q + flip).getWorldPosition(new T.Vector3()), s = at("UpperArm_"), h = at("Hand_"), turn = new T.Quaternion().setFromUnitVectors(h.clone().sub(s).normalize(), new T.Vector3(0, 0, 1)), P1 = [], U = [], I = [], map = new Map(), v = new T.Vector3(), idx = G.index; let long = 0;
    for (let t = 0; t < idx.count; t += 3) { const tri = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)]; if (tri.some((i) => w[i] < .4)) continue; for (const i of tri) { if (!map.has(i)) { map.set(i, P1.length / 3); v.fromBufferAttribute(A1.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).sub(s).applyQuaternion(turn); long = Math.max(long, v.z); P1.push(v.x, v.y, v.z); U.push(A1.uv.getX(i), A1.uv.getY(i)); } I.push(map.get(i)); } }
    const b = new T.BufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute(P1, 3)); b.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals(); return { b, long, map: m.material.map };
  })();
  const a = new T.Group(), shape = kept.b.clone(), m = S.add(a, shape, S.own(new T.MeshStandardMaterial({ map: kept.map, roughness: .8, side: T.DoubleSide }))); m.castShadow = m.receiveShadow = false; const p0 = kept.b.attributes.position.array, p = shape.attributes.position, elbow = kept.long * .5; m.frustumCulled = false;
  /** Makes the arm longer without pulling the paw out of shape: only the part above the elbow stretches, and the paw stays round. */
  const stretch = (L) => { const more = L - kept.long; for (let i = 0; i < p.count; i++) { const z = p0[i * 3 + 2], k = Math.min(1, Math.max(0, z / elbow)), t = Math.min(1, Math.max(0, (z - elbow) / (kept.long - elbow))), fat = 1 + .5 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .5) * (1 - t * t * .25) - .22 * (1 - k); p.setXYZ(i, p0[i * 3] * fat, p0[i * 3 + 1] * fat, z + more * k); } p.needsUpdate = true; };
  return Object.assign(a, { stretch, d, out: 0, lift: 0, hide: 0, long: kept.long });
}

/** Plays one round. Gives back { won, score, winner, rival }. */
export async function play(ctx, { level = "normal", seed = (Math.random() * 1e9) | 0, coach = true, slow = true } = {}) {
  clear(); tidy(); P.place("party"); A.tune("waltz"); A.hush(1);
  const names = START.map((g) => g[0]), sim = new Crowd(names, { seed, level }), y = sim.you, boss = cast[HIM], G = sim.guests;
  at(HIM, 0, sim.boss.z, 0, "custom_applaud", HIS); G.forEach((g) => at(g.name, g.x, g.z, Math.PI, "custom_breathe"));
  P.gaze.visible = true; const fan = P.gaze.children[0].material;
  // ---- her eyes and her paws
  const eyes = { x: 0, lean: 0, tilt: 0, bob: 0, jolt: 0, nod: 0 }, hands = new T.Group(); S.scene.add(hands); prop(hands);
  const arms = await Promise.all([-1, 1].map((d) => herArm(d))); ctx.check(); arms.forEach((a) => hands.add(a)); let push = null; const warmth = prop(S.shine("255,196,150", .9, .5)); warmth.visible = false; L.loose.clear(); const nods = names.map((n) => L.nudge(cast[n].bone("Head"))), who = names.map((n) => cast[n]), hisHead = L.nudge(boss.bone("Head"));
  let wide = 50;
  S.lens.fn = (c, dt, W, H) => {
    const r = W / H; wide = clamp(2 * Math.atan(Math.tan(17.5 * DEG) / r) / DEG, 40, 62); c.fov = wide; c.aspect = r;
    c.position.set(eyes.x + eyes.jolt * .1, 1.62 + Math.sin(eyes.bob) * .014 - eyes.nod * .12, 3.25 - eyes.lean); c.rotation.set(-.15 - eyes.nod * .25, Math.atan2(eyes.x - sim.boss.x, 4.75) * .92, -eyes.tilt, "YXZ"); c.updateMatrixWorld();
    hands.position.copy(c.position); hands.quaternion.copy(c.quaternion);
  };
  // At rest her paws hover at the bottom of the picture. For a shove both go out together, flat on somebody's back, and stay there while they slide.
  const REACH = .13, HOLD = .52, BACK = .85, from = new T.Vector3(), rest0 = new T.Vector3(), to = new T.Vector3(), spotW = new T.Vector3();
  const place = (dt) => {
    const tall = Math.tan(wide * DEG / 2), half = Math.min(tall * innerWidth / innerHeight, .42); if (push) { push.t += dt; if (push.t > BACK) push = null; }
    const k = !push ? 0 : push.t < REACH ? soft(push.t / REACH) : push.t < HOLD ? 1 : 1 - soft((push.t - HOLD) / (BACK - HOLD)); eyes.lean = !push ? 0 : k * clamp(3.25 - push.g.z - 1.75, .45, 1.15);
    for (const a of arms) {
      a.out = Math.max(0, a.out - dt * 2); a.lift += (a.hide - a.lift) * Math.min(1, dt * 11); const f = Math.sin(Math.min(1, a.out) * Math.PI), h = a.lift, sway = Math.sin(eyes.bob + a.d) * .014;
      from.set(a.d * half * .86, -tall * .86 - .14, -.72); rest0.set(a.d * half * (.62 - .42 * h - .2 * f), -tall * (.66 - .58 * h - .4 * f) + sway, -1.08 - .1 * f + .2 * h); to.copy(rest0);
      if (push && k > 0) { const g = push.g, side = a.d === -push.dir; spotW.set(g.x - push.dir * (side ? .3 : .04), side ? 1.02 : .9, g.z + (side ? .24 : .42)); hands.worldToLocal(spotW); const far = spotW.clone().sub(from), long = far.length(); if (long > 1.7) spotW.copy(from).addScaledVector(far, 1.7 / long); to.lerp(spotW, k); }
      const long = to.distanceTo(from); a.position.copy(from); a.up.set(0, 1, 0); hands.updateMatrixWorld(true); a.lookAt(hands.localToWorld(to.clone())); const thick = .92 + .1 * k; a.scale.setScalar(thick); a.stretch(long / thick);
    }
    // A little warmth where her paws touch.
    warmth.visible = !!push && k > .5; if (warmth.visible) { warmth.position.set(push.g.x - push.dir * .1, 1.0, push.g.z + .5); warmth.material.opacity = (k - .5) * 1.1; warmth.scale.setScalar(.5 + .5 * k); }
  };
  // ---- the words and buttons
  const hud = show("hud", `<div class=row><span id=lead>Catch his eye</span><span id=clock>0:${LONG}</span></div><div class=bar><i id=fill></i><u id=mark></u></div><p id=cue></p><p id=arrow></p>`); $("tags").hidden = false; $("tags").innerHTML = "";
  const tag = (cls) => { const e = document.createElement("span"); e.className = "tag " + cls; $("tags").append(e); return e; }, shoveTag = tag("sh"), crossTag = tag("cr"), himTag = tag("hm"), heartTag = tag("ht"); heartTag.textContent = "\u2665\ufe0e"; himTag.textContent = HIM; shoveTag.textContent = "Tap to shove"; crossTag.textContent = "!";
  const spot = new T.Vector3(), seat = (x, h, z) => { spot.set(x, h, z).project(S.camera); return [(spot.x + 1) / 2 * innerWidth, (1 - spot.y) / 2 * innerHeight]; };
  const pop = (text, x, h, z, cls = "") => { const e = tag("pop " + cls); e.textContent = text; const [a, b] = seat(x, h, z); e.style.left = clamp(a, 70, innerWidth - 70) + "px"; e.style.top = clamp(b, 120, innerHeight - 90) + "px"; setTimeout(() => e.remove(), 1000); };
  let cueEnds = 0, cueText = ""; const cue = (t, long = 1.4) => { cueEnds = sim.t + long; if (t !== cueText) { cueText = t; $("cue").textContent = t; } };
  const burst = (from, to, n = 7) => { for (let i = 0; i < n; i++) { const h = prop(Q.heart(.07 + Math.random() * .08), ...from), dx = (Math.random() - .5) * .8, up = .3 + Math.random() * .5; over(.7 + Math.random() * .35, (k) => { h.position.set(from[0] + (to[0] - from[0]) * k + dx * Math.sin(k * 3.1), from[1] + (to[1] - from[1]) * k + up * Math.sin(k * 3.1), from[2] + (to[2] - from[2]) * k); h.rotation.y += .12; h.scale.setScalar((.07 + .1 * (1 - k)) * (k > .85 ? (1 - k) / .15 : 1) + .001); }).then(() => h.removeFromParent()); } };
const puffs = (x, z, dir) => { for (let i = 0; i < 5; i++) { const p = prop(S.shine("235,220,240", .5, .22), x - dir * i * .07, .08, z + .1), a = Math.random(); over(.6, (k) => { p.position.set(x - dir * (i * .07 + k * .35), .08 + k * (.12 + a * .16), z + .1); p.scale.setScalar(.2 + k * .3); p.material.opacity = .8 * (1 - k); }).then(() => p.removeFromParent()); } }; // feet skidding on the rug
  // ---- your hands
  let going = 0; const keys = new Set(), inp = { shove: null };
  const guestAt = (px, py) => { let best = -1, near = -9; for (const g of G) { if (g.z < -.3 || g.fall > .9) continue; const [x0, y0] = seat(g.x - .36, 1.5, g.z), [x1] = seat(g.x + .36, 1.5, g.z), [, y1] = seat(g.x, .1, g.z); if (px > x0 && px < x1 && py > y0 && py < y1 && g.z > near) { near = g.z; best = g.i; } } return best; };
  const ahead = () => { if (y.blocker >= 0 && G[y.blocker].z > -.3) return y.blocker; const c = G.filter((g) => g.angry > 0); if (c.length) return c[0].i; return guestAt(innerWidth / 2, innerHeight * .55); };
  const canvas = document.querySelector("canvas"); let drag = null; const wheel = () => 3.1 / Math.max(320, Math.min(innerWidth, 900));
  const down = (e) => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: y.want, t: e.timeStamp, g: guestAt(e.clientX, e.clientY), far: 0, done: false }; try { canvas.setPointerCapture(e.pointerId); } catch {} };
  const slide = (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, took = e.timeStamp - drag.t; drag.far = Math.max(drag.far, Math.hypot(dx, e.clientY - drag.y)); if (drag.g >= 0 && !drag.done && took < 200 && Math.abs(dx) > 34) { inp.shove = [drag.g, Math.sign(dx)]; drag.done = true; } if (drag.done || (drag.g >= 0 && took < 200)) { return; } drag.base ??= dx; y.want = clamp(drag.x0 + (dx - drag.base) * wheel(), -EDGE, EDGE); moved = true; };
  const up = (e) => { if (!drag || e.pointerId !== drag.id) return; if (!drag.done && drag.g >= 0 && drag.far < 14 && e.timeStamp - drag.t < 450) inp.shove = [drag.g, 0]; drag = null; };
  const key = (e) => { const k = e.key.toLowerCase(); if (e.type === "keyup") { keys.delete(k); return; } if (["arrowleft", "arrowright", "arrowup", " "].includes(k)) e.preventDefault(); if (e.repeat) return; keys.add(k); if (k === "arrowup" || k === "w" || k === " ") { const g = ahead(); if (g >= 0) inp.shove = [g, 0]; } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", slide); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", key);
  const off = () => { canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", slide); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up); removeEventListener("keydown", key); removeEventListener("keyup", key); };
  // ---- every frame
  let moved = false, shoved = false, pace = slow ? .12 : 1, lastTick = 99, bumpN = 0; const doing = {}; const act = (n, m, o) => { if (doing[n] === m) return; doing[n] = m; cast[n].play(m, o); }, look = (n, f) => { const k = JSON.stringify(f); if (cast[n].mood !== k) { cast[n].mood = k; cast[n].face(f); } };
  names.concat(HIM).forEach((n) => { cast[n].mood = ""; });
  const hear = { glance() {}, seen() { A.sfx.seen(); cue(sparks ? "He’s looking at you" : "He can see you. Stay there!", 1.6); },
    shove({ i, dir }) { shoved = true; const g = G[i]; push = { g, dir, t: 0 }; eyes.jolt = dir * .6; setTimeout(() => A.sfx.shove(), 70); setTimeout(() => { if (ctx.live) { puffs(g.x, g.z, dir); L.loose.toss(g.x, 1.05, g.z + .25, 13, { push: dir * .9, up: 1.5 }); L.puffOfWind(1.4); } }, 150); pop(["Shove!", "Excuse me!", "Coming through!", "Mind out!"][bumpN++ % 4], g.x, 1.55, g.z, "big"); navigator.vibrate?.(18); },
    domino({ i }) { A.sfx.domino(); const g = G[i]; pop("Oops!", g.x, 1.5, g.z); }, rude() { pop("He saw that!", sim.boss.x, 1.75, sim.boss.z, "bad"); A.sfx.oof(); look(HIM, { eyes: "wide", mouth: "o", brows: "raised" }); shock = 1; },
    spark({ combo }) { sparks++; A.sfx.spark(combo); burst([sim.boss.x, 1.25, sim.boss.z + .3], [eyes.x + (Math.random() - .5) * .5, 1.25, 2.3], 3 + combo * 2); heartTag.classList.remove("hit"); void heartTag.offsetWidth; heartTag.classList.add("hit"); L.puffOfWind(1 + combo * .5); L.loose.toss(sim.boss.x, 1.3, sim.boss.z + .2, 4 + combo * 3, { up: 1.5, wide: .9 }); const word = ["", "Oh, hello", "He’s smiling", "He’s smitten", "He’s melting"][combo]; if (combo !== told) pop(word, sim.boss.x, 1.75, sim.boss.z, "love"); told = combo; melt = 1.1; },
    cross({ i }) { A.sfx.caught(); }, bumped({ i, dir }) { A.sfx.oof(); navigator.vibrate?.([20, 40, 30]); eyes.jolt = dir * 3; over(.5, (k) => { eyes.tilt = dir * .16 * Math.sin(k * Math.PI); }); cue(`${G[i].name} shoved you!`, 1.1); }, rival({ i }) { A.sfx.rival(); const g = G[i]; burst([g.x, 1.1, g.z], [sim.boss.x, 1.2, sim.boss.z + .3], 3); }, over() {} };
  let melt = 0, shock = 0, sparks = 0, told = 0;
  let beat = 0, tip = 0; const onYou0 = () => y.seen > 0 && y.clear;
  const draw = (dt) => {
    const b = sim.boss; eyes.x += (y.x - eyes.x) * Math.min(1, dt * 22); eyes.jolt *= 1 - Math.min(1, dt * 6); eyes.bob += dt * (2 + Math.abs(y.v) * 6); beat += dt * 2.25; lush.love.value += ((onYou0() ? .42 + .13 * y.combo : 0) - lush.love.value) * Math.min(1, dt * 2.6); L.lightFrom(lush.beam, P.party.moon, S.camera, .8); if (Math.abs(eyes.tilt) < .02 || y.stun <= 0) eyes.tilt += (clamp(y.v * .012, -.04, .04) - eyes.tilt) * Math.min(1, dt * 8); place(dt);
    boss.body.position.set(b.x, 0, b.z); boss.body.rotation.set(0, b.yaw, 0); melt = Math.max(0, melt - dt); shock = Math.max(0, shock - dt); const onYou = y.seen > 0 && y.clear; act(HIM, Math.abs(b.tx - b.x) > .25 && b.turning > .1 ? "custom_walk" : melt > 0 ? "custom_nod" : onYou ? "custom_breathe" : "custom_applaud"); if (!onYou && y.charge <= 0) told = 0; look(HIM, melt > 0 && y.combo > 1 ? { eyes: "hearts", mouth: "own" } : shock > 0 ? { eyes: "wide", mouth: "o", brows: "raised" } : onYou ? { eyes: "own", mouth: "own", brows: "raised" } : HIS); boss.glow(onYou && y.combo > 0); tip += ((onYou ? 1 : 0) - tip) * Math.min(1, dt * 4); hisHead(0, 0, tip * (.13 + .04 * Math.sin(beat)));
    P.gaze.position.set(b.x, 0, b.z); P.gaze.rotation.y = b.yaw; P.gaze.scale.set(Math.tan(HALF) / Math.tan(P.GAZE.wide) * 1.45, 1, 1.45); fan.opacity += ((b.sure > 0 ? (onYou ? .78 : .5) : .2) - fan.opacity) * Math.min(1, dt * 9); fan.color.set(onYou ? "#ff8fb4" : "#ffd24a");
    for (const g of G) { const c = cast[g.name], B = c.body; if (who[g.i] !== c) { who[g.i] = c; nods[g.i] = L.nudge(c.bone("Head")); doing[g.name] = ""; c.mood = ""; puffs(g.x, g.z, 1); } B.position.set(g.x, g.fall > 0 ? Math.abs(Math.sin(g.fall * 7)) * .05 * g.fall : 0, g.z); let to = Math.atan2(b.x - g.x, b.z - g.z); if (g.fall > 0) to = Math.sign(g.vx || 1) * .5; else if (g.angry > 0) to = Math.atan2(eyes.x - g.x, 3.2 - g.z); let d = (to - B.rotation.y) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; B.rotation.y += d * Math.min(1, dt * (g.fall > 0 ? 12 : 8)); const lean = g.fall > 0 ? -Math.sign(g.vx) * Math.min(.5, Math.abs(g.vx) * .22 + g.fall * .12) : g.angry > 0 ? 0 : Math.sin(beat + g.i * .5) * .045; B.rotation.z += (lean - B.rotation.z) * Math.min(1, dt * 10); const sq = g.fall > 0 ? 1 + Math.sin(g.fall * 16) * .07 * Math.min(1, g.fall) : 1 + Math.abs(Math.sin(beat + g.i * .5)) * .014; B.scale.set(1 / sq, sq, 1 / sq); nods[g.i](g.fall > 0 ? 0 : Math.sin(beat * 2 + g.i) * .025, g.fall > 0 || g.angry > 0 ? 0 : Math.sin(beat * .31 + g.i * 2.1) ** 3 * .34, g.fall > 0 ? 0 : -Math.sin(beat + g.i * .5) * .05);
      act(g.name, g.fall > 0 ? "custom_slip" : g.angry > 0 ? "angry" : g.wave > 0 ? "wave" : Math.abs(g.vx) > .3 ? "custom_walk" : "custom_breathe", { fade: .15 }); look(g.name, g.fall > 0 ? { eyes: g.fall > 1 ? "wide" : "dizzy", mouth: "o", brows: "worried" } : g.angry > 0 ? { eyes: "own", mouth: "frown", brows: "angry" } : g.wave > 0 ? { eyes: "stars", mouth: "open" } : g.clear ? HAPPY : { eyes: "own" }); }
    // what the screen says
    const r = sim.best, top = Math.max(12, y.score * 1.12, r.score * 1.12); $("fill").style.width = y.score / top * 100 + "%"; $("mark").style.left = r.score / top * 100 + "%"; $("lead").textContent = y.score + r.score < .6 ? "Catch his eye" : y.score > r.score ? "You’re winning" : `${r.name} is winning`; $("fill").className = y.score > r.score ? "up" : "";
    const left = Math.max(0, Math.ceil(LONG - sim.t)); if (left !== lastTick) { lastTick = left; $("clock").textContent = "0:" + String(left).padStart(2, "0"); $("clock").className = left <= LAST ? "hot" : ""; if (left <= LAST && left > 0) { A.sfx.tick(1 - left / 5); if (left === LAST) cue("Last look counts double!", 2); } }
    const block = y.seen > 0 && !y.clear ? G[y.blocker] : null, cross = G.find((g) => g.angry > 0); const pin = (e, g, h) => { e.hidden = !g; if (g) { const [a, q] = seat(g.x, h, g.z); e.style.left = clamp(a, 66, innerWidth - 66) + "px"; e.style.top = clamp(q, 128, innerHeight - 90) + "px"; } }; pin(shoveTag, block && block.fall <= 0 ? block : null, 1.05); shoveTag.textContent = shoved ? "Shove!" : "Tap to shove"; pin(crossTag, cross && cross !== block ? cross : null, 1.6);
    pin(heartTag, onYou || y.charge > 0 ? b : null, 1.86); heartTag.style.setProperty("--p", 12 + y.charge * 76 + "%"); pin(himTag, !onYou && y.charge <= 0 && G.some((g) => Math.abs((g.x - eyes.x) / (3.25 - g.z) - (b.x - eyes.x) / (3.25 - b.z)) < .13) ? b : null, 1.62);
    const want = b.x + Math.tan(b.yaw) * (YOU_Z - b.z), gap = want - y.x, reach = Math.abs(want) < EDGE + .5; const dir = !y.seen && b.turning < .3 && reach ? Math.sign(gap) : 0; $("arrow").className = dir ? (dir < 0 ? "l" : "r") : "";
    if (sim.t > cueEnds) { const t = block ? `${block.name} is in the way` : !y.seen && dir && !moved && coach ? "Drag to slide into his view" : ""; if (t !== cueText) { cueText = t; $("cue").textContent = t; } }
  };
  $("white").className = ""; $("black").className = "off"; let left = 0; const T0 = sim; window.game = { sim, inp, G, y };
  await new Promise((yes, no) => { const stop = always((dt) => {
    if (!ctx.live) { stop(); off(); no(ctx); return; }
    pace = Math.min(1, pace + dt * (pace < .3 ? .22 : 1.1)); S.pace.v = pace; const side = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0); if (side) { y.want = clamp(y.x + side * .42, -EDGE, EDGE); moved = true; going = side; } else if (going) { y.want = y.x; going = 0; }
    if (inp.shove) { const [i, d] = inp.shove; inp.shove = null; sim.shove(i, d); }
    left = Math.min(left + dt * pace, .2); while (left >= 1 / 90 && !sim.over) { left -= 1 / 90; sim.step(1 / 90); } for (const e of sim.said.splice(0)) hear[e.what]?.(e); draw(dt); if (sim.over) { stop(); off(); yes(); }
  }); }).catch(() => ctx.check());
  const calm = always((dt) => { lush.love.value += ((sim.winning ? .5 : 0) - lush.love.value) * Math.min(1, dt * 3); }); const won = sim.winning; const res = { won, score: Math.round(y.score * 10), rival: sim.best.name, rivalScore: Math.round(sim.best.score * 10), sim };
  // ---- time's up. Everyone stops, and he turns to whoever won.
  $("arrow").className = ""; cue("", 0); $("cue").textContent = ""; $("tags").innerHTML = ""; A.tune(""); A.sfx.strike(); S.pace.v = .06; P.gaze.visible = false; const w = sim.best, yaw = won ? Math.atan2(eyes.x - sim.boss.x, 4.7) : Math.atan2(w.x - sim.boss.x, w.z - sim.boss.z); boss.face({ eyes: "wide", mouth: "own", brows: "raised" });
  const keep = always((dt) => place(dt)); await rest(ctx, .9, false); S.pace.v = .5; names.forEach(part); act(HIM, "custom_breathe"); await Promise.race([turnTo(HIM, yaw, .9), rest(ctx, 2, false)]); ctx.check(); await rest(ctx, .5, false); keep(); calm(); return res;
}
/** Steps aside, out of the line between him and her. */
function part(n) { const p = cast[n].body.position, b = cast[HIM], X = S.camera.position.x * .7, path = b.body.position.x + (X - b.body.position.x) * (p.z + 1.5) / 2.75, off = p.x - path; if (Math.abs(off) < .95) move(n, path + (off < 0 ? -1 : 1) * 1.05, p.z, .8, soft); }
/** He comes over to her. */
export async function met(ctx) {
  lush.love.value = .5; lush.beam.value.z = 0; if (!S.rooms.party.visible) P.place("party");   $("hud").hidden = true; $("black").className = "off"; S.pace.v = 1; A.tune("heart"); A.hush(.9); const b = cast[HIM]; b.face({ eyes: "own", mouth: "own" }); b.glow(true); b.play("custom_walk"); for (const [n] of START) { const g = cast[n], p = g.body.position; g.play("custom_breathe"); g.face({ eyes: "own", mouth: "frown", brows: "angry" }); g.body.rotation.z = 0; part(n); }
  await Promise.race([move(HIM, S.camera.position.x * .7, 1.35, 2.3), rest(ctx, 3)]); b.play("custom_breathe"); await rest(ctx, .35);
  const g = START.map((q) => q[0]); clear(); P.place("party"); for (const [n, x, z] of [["Monocle", -1.35, -1.5], ["Montague", 1.45, -1.55]]) at(n, x, z, -x * .4, "custom_breathe", { eyes: "own", mouth: "frown", brows: "angry" });
  at(HIM, -.55, 0, 1.0, "custom_breathe", { eyes: "dots", mouth: "own" }); b.glow(true, true); at(HER, .55, 0, -1.0, "custom_breathe", { eyes: "happy", mouth: "own" }); track(cam([0, .92, 0], [0, .07, 1], 2.75, { low: 60 }), { w: 2.45 }, 7);
  await rest(ctx, .8); await say(ctx, HIM, "I don’t believe we’ve met."); cast[HER].face({ eyes: "wink", mouth: "own" }); cast[HIM].face({ eyes: "hearts", mouth: "own" }); await say(ctx, HER, "No. We haven’t."); await rest(ctx, .5); $("black").style.transitionDuration = "0s"; $("black").className = ""; A.tune(""); A.sfx.pin(); await rest(ctx, .9, false);
}
/** He goes to somebody else, and she has to watch. */
export async function missed(ctx, r) {
  clear(); P.place("party"); const others = START.map((g) => g[0]).filter((n) => n !== r.rival); at(HIM, .5, 0, -1.0, "custom_applaud", HIS); at(r.rival, -.5, 0, 1.0, "wave", { eyes: "stars", mouth: "open" }); at(others[0], -1.5, -1.5, .5, "custom_breathe", { eyes: "own", mouth: "frown", brows: "angry" }); at(others[1], 1.6, -1.55, -.5, "custom_breathe", { eyes: "own", mouth: "frown", brows: "angry" });
  A.tune("alone"); A.sfx.empty(); track(cam([0, .72, 0], [0, .07, 1], 2.7, { low: innerHeight * .28 }), { w: 2.45 }, 6); await rest(ctx, 1.1);
}
