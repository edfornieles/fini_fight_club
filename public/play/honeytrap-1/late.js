// What chapters 3 and 4 share: setting a place, his dressing gown, his sweat, his glasses, the photographers.
import * as S from "./stage.js";
import * as R from "./sets3.js";
import * as L from "./lush.js";
import * as A from "./sound.js";
import { BOSS as HIM } from "./names.js";
import { $, cast, T, at, always, over, prop, clear, undo, grip, aim, show, rest, say, track, cam, soft } from "./direct.js";
import { tidy } from "./opening.js";
export { R };
export const V3 = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI, calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Clears the scene and goes somewhere. key is where the sun or the lamp stands. */
export function set(place, { mood = place, key = [-2, 4, 4], bed, sofa, doors, table = true } = {}) { clear(); tidy(); R.place(place, mood); undo.push(() => S.key.position.set(2.5, 5, 4)); S.key.position.set(...key); R.bed.visible = !!bed; R.sofa.visible = !!sofa; R.tv.visible = false; R.doors.visible = !!doors; R.boardTable.visible = table; }
const kept = new Map();
/** A prop that's slow to make: made once, then lent out again. */
export const again = (key, make, ...where) => { let o = kept.get(key); if (!o) kept.set(key, (o = make())); o.scale.setScalar(1); return prop(o, ...where); };
/** Puts a chapter's name over the scene for a moment. */
export async function title(ctx, small, big, secs = 1.9) { const c = show("card", `<div class=title><p>${small}</p><h2>${big}</h2></div>`); c.style.pointerEvents = "none"; undo.push(() => { c.style.pointerEvents = ""; }); await rest(ctx, secs); c.hidden = true; c.style.pointerEvents = ""; }
/** Keeps a paw on a spot: to can be a place, or something that gives one. k eases it on. */
export const reach = (n, side, to, secs = 0) => { const g = { k: secs ? 0 : 1, to }; g.stop = always(() => aim(n, side, typeof g.to === "function" ? g.to() : g.to, g.k)); if (secs) over(secs, (k) => { g.k = k; }, soft); return g; };
/** Something in a paw: the arm points at want, and the thing sits in the paw, wherever the paw really gets to. */
export const carry = (n, side, o, want, off) => { const hand = cast[n].bone("Hand_" + side), h = new T.Vector3(), g = { want, on: true }, go = () => { aim(n, side, g.want); hand.getWorldPosition(h); o.position.set(h.x + off[0], h.y + off[1], h.z + off[2]); }; go(); g.stop = always(go); return g; };
// ---- the dressing gown: the black jacket becomes plum silk and the jeans become striped pyjamas
let skins = null;
export function robe() {
  if (!skins) { skins = []; cast[HIM].body.traverse((o) => { if (!o.isMesh || o.material.name !== "normal") return; const m = o.material.map, c = document.createElement("canvas"), i = m.image; c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let p = 0; p < a.length; p += 4) { const r = a[p], G = a[p + 1], b = a[p + 2], mx = Math.max(r, G, b), mn = Math.min(r, G, b), n = p / 4, x = n % c.width, y = n / c.width | 0; if (b > r * 1.35 && b > 70 && b > G * 1.05) { const s = (x + y) % 26 < 13; a[p] = s ? 255 : 150; a[p + 1] = s ? 246 : 180; a[p + 2] = s ? 240 : 236; } else if (mx - mn < 34 && mx < 185 && !(r > G * 1.18)) { const l = mx / 255; a[p] = 122 + l * 190; a[p + 1] = 38 + l * 150; a[p + 2] = 92 + l * 150; } } g.putImageData(d, 0, 0); const t = S.lighten(new T.CanvasTexture(c)); t.flipY = m.flipY; t.colorSpace = m.colorSpace; t.wrapS = m.wrapS; t.wrapT = m.wrapT; const night = o.material.clone(); night.map = t; skins.push([o, o.material, night]); }); }
  for (const [o, , n] of skins) o.material = n; undo.push(() => { for (const [o, day] of skins) o.material = day; });
}
/** How fogged up his glasses are, from 0 to 1. */
let glass = null;
export function fog(k) { if (!glass) { cast[HIM].glasses.traverse((o) => { if (o.isMesh && o.geometry.type === "CircleGeometry") glass = o.material; }); } const f = (q) => { glass.opacity = .07 + .73 * q; glass.emissive.set("#ffffff"); glass.emissiveIntensity = .25 * q; }; f(k); if (k) undo.push(() => f(0)); }
/** Sweat that runs. set(0 to 12) says how much. */
export function sweat(n = HIM, z = .5) {
  const s = { level: 0, want: 0, set(v, now) { s.want = v; if (now) s.level = v; } }, all = Array.from({ length: 12 }, (_, i) => { const o = prop(R.drop(.085 + .035 * ((i * 5) % 3) / 2), 0, -5, 0); o.size = o.scale.x; o.a = (i * .37) % 1; o.d = i % 2 ? 1 : -1; o.row = (i >> 1) % 2; return o; });
  always((dt) => { s.level += Math.sign(s.want - s.level) * Math.min(Math.abs(s.want - s.level), dt * 7); const b = cast[n].body, h = b.position; all.forEach((o, i) => { const on = Math.max(0, Math.min(1, s.level - i)); o.visible = on > .02; if (!o.visible) return; o.a = (o.a + dt * (.1 + s.level * .035)) % 1; const a = o.a, show = Math.min(1, a * 7, (1 - a) * 5) * on; o.scale.setScalar(Math.max(.001, o.size * show)); o.position.set(h.x + o.d * (.5 + .16 * Math.sin(a * 2.6) + o.row * .13) - b.rotation.z * 1.1, h.y + 1.36 - a * .72, h.z + z - o.row * .05); o.rotation.z = o.d * (-.35 - .25 * a); }); }); return s;
}
// ---- the photographers behind him
const PRESS = [["Snap", -2.1, -2.15, .35], ["Pink", -1.05, -2.2, .35], ["Press3", 1.15, -2.2, .35], ["Snap2", 2.15, -2.15, .35], ["Turnip", -1.65, -3.3, .75], ["Chef", -.55, -3.35, .75], ["Moss", .6, -3.35, .75], ["Contessa", 1.7, -3.3, .75]];
export function press(face = {}) {
  PRESS.forEach(([n, x, z, y], i) => { at(n, x, z, -x * .18, "custom_breathe", face, { y, speed: .8 + (i * .13) % .4 }); if (i % 2 === 0) grip(n, prop(R.camera35(), x + .02, y + .62, z + .62, .9, 0, -x * .12), .2, -.02); });
  const spot = (i, s = 1.4) => { const [, x, z, y] = PRESS[i], f = prop(S.shine("255,255,255", 1, s), x + .05, y + .8, z + .8); over(.28, (k) => { f.material.opacity = (1 - k) ** 2; f.scale.setScalar(s * (.6 + k * .5)); }).then(() => f.removeFromParent()); };
  const p = { rate: 0, face: (f) => PRESS.forEach(([n]) => cast[n].face(f)), flash(n = 1) { for (let i = 0; i < n; i++) spot([0, 2, 4, 6, 1, 7, 3, 5][(p.i = (p.i ?? 0) + 1) % 8], calm ? .8 : 1.1 + (i % 3) * .4); A.sfx.snap(); }, jump() { PRESS.forEach(([n, , , y], i) => { const b = cast[n].body; over(.45, (k) => { b.position.y = y + Math.abs(Math.sin(k * PI * 2)) * .09 * (1 - k * .5); }); void i; }); } };
  // Never more than two bursts a second, whatever is going on.
  let t = .4; always((dt) => { if (!p.rate) return; t -= dt; if (t <= 0) { t = Math.max(.5, 1 / p.rate) * (.8 + Math.random() * .5); p.flash(calm ? 1 : p.rate > 1.4 ? 2 : 1); } }); return p;
}
/** The hearing room, with him at the table. */
export function hearing(face, crowd = {}) { set("hear", { key: [2.4, 5.5, 4.2] }); const p = press(crowd); at(HIM, 0, .05, 0, "custom_breathe", face, { y: .16 }); return p; }
/** Little messages that pop up over the picture: [words, css]. */
export function pills(list) { const t = $("tags"); t.hidden = false; t.innerHTML = ""; return list.map(([w, css]) => () => { t.insertAdjacentHTML("beforeend", `<div class="pill in" style="${css}">${w}</div>`); }); }
/** A phone with a picture on it. */
export const mobile = (key, bg, lines, s = 1.05) => again("phone" + key, () => R.phone((c) => { c.fillStyle = bg; c.fillRect(0, 0, 420, 800); c.fillStyle = "#fff"; c.textAlign = "center"; for (const [w, size, y] of lines) { c.font = `700 ${size}px Fam`; c.fillText(w, 210, y); } if (key === "call") { c.fillStyle = "#5fdcae"; c.beginPath(); c.arc(210, 620, 72, 0, 7); c.fill(); } }, s));
export { say, track, cam };
