// Shared by every drama and game: who stands where, what they say, how the camera moves, and waiting.
import * as S from "./stage.js";
import * as A from "./sound.js";
import { GONE } from "./sequence.js";
import { SPY, BOSS } from "./names.js";
export const $ = (id) => document.getElementById(id), { cast, T } = S, FAST = new URLSearchParams(location.search).has("fast");
export const show = (id, html) => { const e = $(id); e.hidden = html == null; if (html != null) e.innerHTML = html; return e; };
// ---- things that happen a little every frame
let jobs = []; const loose = [];
/** Things to put back when the scene is cleared: whoever changes something that outlives a scene adds how to undo it. */
export const undo = [];
/** Calls fn(0 to 1) for that many seconds. The promise ends when it's finished. */
export const over = (secs, fn, bend = (k) => k) => new Promise((done) => { jobs.push({ t: 0, secs, fn: (k) => fn(bend(k)), done }); });
/** Calls fn(dt, time) until the scene is cleared. */
export const always = (fn) => { const j = { fn, on: true }; jobs.push(j); return () => { jobs = jobs.filter((x) => x !== j); }; };
export const soft = (k) => k * k * (3 - 2 * k);
let clock = 0;
S.each.fn = (dt) => { clock += dt; for (const j of [...jobs]) { if (j.on) j.fn(dt, clock); else { j.t += dt; const k = Math.min(1, j.t / j.secs); j.fn(k); if (k >= 1) { jobs = jobs.filter((x) => x !== j); j.done(); } } } };
/** Puts a prop in the scene. It's taken away again when the scene is cleared. */
export const prop = (o, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) => { S.scene.add(o); loose.push(o); o.visible = true; o.position.set(x, y, z); o.scale.multiplyScalar(s); o.rotation.set(rx, ry, rz); return o; };
export const lend = (o, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) => { o.visible = true; o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(rx, ry, rz); return o; }; // for the ones that are kept: the tape, the envelope
export function clear() {
  A.hushVoice(); for (const f of undo.splice(0)) f(); jobs.forEach((j) => j.stop?.()); jobs = []; loose.splice(0).forEach((o) => o.removeFromParent()); S.lens.fn = null; S.pace.v = 1; tapped = null;
  for (const n in cast) { S.put(n); cast[n].body.scale.setScalar(1); cast[n].face(); cast[n].glow(false, true); }
  for (const id of ["cap", "hud", "card", "tags", "how"]) $(id).hidden = true; $("tint").className = "";
}
// ---- people
export const at = (n, x, z, turn = 0, move = "custom_breathe", face, o = {}) => { const c = cast[n]; if (!c) return; S.put(n, [x, o.y || 0, z], turn); if (face) c.face(face); c.play(move, { fade: 0, ...o }); };
/** Points a paw at a spot, whatever else the body is doing. k is how much, from 0 to 1. */
const V = () => new T.Vector3(), Qn = () => new T.Quaternion();
export function aim(n, side, to, k = 1) {
  const c = cast[n], up = c.bone("UpperArm_" + side), fore = c.bone("ForeArm_" + side), hand = c.bone("Hand_" + side); if (k <= 0) return; c.body.updateMatrixWorld(true);
  const s = up.getWorldPosition(V()), h = hand.getWorldPosition(V()), q = Qn().setFromUnitVectors(h.sub(s).normalize(), V().copy(to).sub(s).normalize()), w = q.multiply(up.getWorldQuaternion(Qn())), p = up.parent.getWorldQuaternion(Qn()).invert(); up.quaternion.slerp(p.multiply(w), k); void fore; up.updateMatrixWorld(true);
}
/** Both paws on something, half its width apart, for as long as it lasts. grip.k eases them on and off. */
export function grip(n, o, half = .15, low = 0, k = 1) { const g = { k }; g.stop = always(() => { o.updateMatrixWorld(true); const f = cast[n].body, r = V().set(1, 0, 0).applyQuaternion(f.quaternion); for (const [side, d] of [["L", 1], ["R", -1]]) aim(n, side, o.getWorldPosition(V()).addScaledVector(r, d * half).add(V().set(0, low, 0)), g.k); }); return g; }
export const turnTo = (n, to, secs = .5) => { const b = cast[n].body, a = b.rotation.y; let d = (to - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return over(secs, (k) => { b.rotation.y = a + d * k; }, soft); };
export const move = (n, x, z, secs, bend = (k) => k) => { const p = cast[n].body.position, a = p.x, c = p.z; return over(secs, (k) => { p.x = a + (x - a) * k; p.z = c + (z - c) * k; }, bend); };
// ---- the camera
/** look, from, wide: how much of the scene must fit across. It fits downwards too, so it works on phones and computers. */
export function cam(look, from, wide, o = {}) { const s = { look: [...look], from: [...from], w: wide, h: o.tall ?? wide * 1.08, push: o.push ?? .01 }; S.shot(s, { top: 0, bottom: o.low ?? 0, glide: o.glide }); return s; }
/** Moves a shot from where it is to somewhere new while the scene goes on. */
export function track(s, to, secs, bend = soft) { const a = { look: [...s.look], from: [...s.from], w: s.w, h: s.h }; return over(secs, (k) => { for (const q of ["look", "from"]) if (to[q]) for (let i = 0; i < 3; i++) s[q][i] = a[q][i] + (to[q][i] - a[q][i]) * k; if (to.w) { s.w = a.w + (to.w - a.w) * k; s.h = a.h + ((to.tall ?? to.w * 1.08) - a.h) * k; } }, bend); }
// ---- waiting and talking
let tapped = null; export const tap = () => { tapped?.(); };
export function rest(ctx, secs, canTap = true) { return new Promise((yes, no) => { let t = 0; const stop = always((dt) => { t += dt; if (!ctx.live) { stop(); no(GONE); } else if (t >= secs) end(); }); const end = () => { stop(); if (tapped === hurry) tapped = null; yes(); }, hurry = () => { if (t > .3) end(); }; if (canTap) tapped = hurry; }).then(() => ctx.check()); }
const INK = { [SPY]: "#ff9fc4", [BOSS]: "#8ff5e4", Tape: "#ffd98a", Doorman: "#c9b6ff", Montague: "#ff9df0", Newsreader: "#ffd98a", Senator: "#ffd98a" };
export async function say(ctx, who, text, o = {}) {
  const c = show("cap", "<div class=in><b></b><span></span></div>"); c.querySelector("b").textContent = who; c.querySelector("b").style.color = INK[who] || "#ffd98a"; c.querySelector("span").textContent = text; const long = o.line == null ? 0 : A.line(o.line); if (!long) A.speak(who, text);
  await rest(ctx, FAST ? .15 : (long ? long + .3 : 1.05 + text.length * .041) + (o.stay || 0)); if (!o.keep) $("cap").hidden = true;
}
export const quiet = () => { $("cap").hidden = true; };
/** Black, then the next place. */
export async function cut(ctx, fn, slow = .28) { $("black").style.transitionDuration = slow + "s"; $("black").className = ""; await rest(ctx, slow + .03, false); quiet(); await fn(); await rest(ctx, .06, false); $("black").className = "off"; }
export async function flash(ctx, fn) { $("white").className = "on"; await rest(ctx, .1, false); await fn?.(); $("white").className = ""; }
export const pressed = (root) => new Promise((done) => root.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { A.sfx.tap(); done(b); }, { once: true })));
