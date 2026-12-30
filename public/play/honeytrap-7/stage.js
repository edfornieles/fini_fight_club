// Everything you see in 3D: the restaurant, the office, the vault, the pots, the camera.
import * as T from "three";
import { loadFiniboo, lighten } from "./finiboo.js";
import { paint, lush, level, broke } from "./paint.js";

const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .75, ...o }), gold = (o = {}) => std("#e7b64a", { metalness: .55, roughness: .35, ...o });
/** Marks something as part of a Finiboo, so the painted look inks it like one. */
export const own = (m) => { m.defines = { ...m.defines, OWN: "" }; return m; };
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
/** A picture drawn with code. It's drawn the first time something that wears it is seen, and its canvas goes once the graphics chip has it. */
const paper = (w, h, draw) => { let c = null; const t = new T.CanvasTexture(null); t.colorSpace = T.SRGBColorSpace; Object.defineProperty(t.source, "data", { get() { if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); } return c; }, set(v) { c = v; } }); t.again = () => { c = null; lighten(t); }; return lighten(t); };
const glowDot = (rgb, a) => paper(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(.3, `rgba(${rgb},${a * .4})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const shine = (rgb, a, size) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowDot(rgb, a), blending: T.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; };
const v = (a) => new T.Vector3(...a), ease = (x) => 1 - (1 - x) ** 3;

// ---- the picture and the camera
// With a lot of tabs open a phone can say no to 3D the first time, so it's asked again, more modestly.
const canvas = document.querySelector("canvas"); let gl = null; for (let go = 0; !gl; go++) { try { gl = new T.WebGLRenderer({ canvas, antialias: !go }); } catch (e) { if (go === 3) throw e; await new Promise((yes) => setTimeout(yes, 350)); } }
gl.localClippingEnabled = true; gl.debug.onShaderError = (c, p, a, b) => { console.warn("shader", c.getProgramInfoLog(p), c.getShaderInfoLog(a), c.getShaderInfoLog(b)); broke("shader"); }; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
export const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .05, 60);
scene.background = new T.Color("#1c0a18");
const sky = new T.HemisphereLight("#ffe3ea", "#5a2140", 1.5), key = new T.DirectionalLight("#ffe2bd", 2.6), rim = new T.DirectionalLight("#ff7fb0", 1.6);
key.position.set(2.5, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); key.shadow.bias = -.0005; key.shadow.normalBias = .03; rim.position.set(-3, 3, -3);
scene.add(sky, key, rim);
let W = 1, H = 1, sharp = new URLSearchParams(location.search).has("fast") ? .3 : window.FILM ? 4 : 2; const pad = { top: 90, bottom: 190 }, cam = { pos: v([0, 1.5, 6]), look: v([0, 1, 0]), off: 0, shot: null, t: 0, cut: true };
export function size() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, sharp)); gl.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
addEventListener("resize", size); size();
let big = 1024;
/** How fine the shadows are: what the place asks for, less on lighter phones. */
export function shade(want = big) { big = want; const m = Math.min(want, [2048, 1024, 1024, 512][level.n]); if (key.shadow.mapSize.x === m) return; key.shadow.mapSize.set(m, m); key.shadow.map?.dispose(); key.shadow.map = null; gl.shadowMap.needsUpdate = true; }
/** Phones that struggle get a simpler picture instead of a slow one: 0 is everything, 3 is the lightest. */
export function tier(n) { level.n = Math.max(level.must || 0, Math.min(3, n)); sharp = [2, 1.5, 1.15, 1][level.n]; lush.lite.value = level.n > 1 ? 1 : 0; shade(); gl.shadowMap.autoUpdate = level.n < 2; gl.shadowMap.needsUpdate = true; size(); return level.n; }
let turn = 0;
/** Draws something once, out of sight, so it doesn't stutter the first time it's seen. */
export const send = (t) => gl.initTexture(t);
/** Between chapters: takes pictures and shapes off the graphics chip, because phones close a page that holds too much. Anything wanted again goes back by itself the next time it's seen.
 *  all: even what's on the stage now, for when a film covers it. */
const intact = (i) => i && (i instanceof HTMLImageElement ? i.complete && i.naturalWidth : i.width > 0), SLOTS = ["map", "emissiveMap", "alphaMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap"];
export function free(all = false) {
  const inUse = new Set(), pics = new Set(), forms = new Set(), go = (o, on) => { on &&= o.visible; if (o.geometry) (on && !all ? inUse : forms).add(o.geometry); for (const m of o.material ? [o.material].flat() : []) for (const k of SLOTS) if (m[k]?.isTexture) (on && !all ? inUse : pics).add(m[k]); for (const c of o.children) go(c, on); };
  for (const n in cast) if (all || !cast[n].body.visible) cast[n].rest?.(); go(scene, true);
  for (const g of forms) if (!inUse.has(g)) g.dispose(); for (const t of pics) { if (inUse.has(t)) continue; if (t.again && !t.keep) { t.dispose(); t.again(); } else if (intact(t.image)) t.dispose(); }
}
/** One picture of things as they stand, with nothing moved. */
export const once = () => { for (const n in cast) if (cast[n].body.visible) cast[n].update(0); if (look.paint) paint(gl, scene, camera, 0); else gl.render(scene, camera); };
export const warm = (o) => gl.compile(o, camera, scene);
/** look: the middle of the picture. from: which way the camera stands. w, h: how much must fit. push: slowly closer. */
export function shot(s, { glide = false, top = 90, bottom = 190 } = {}) { cam.shot = s; cam.t = 0; cam.cut = !glide; pad.top = top; pad.bottom = bottom; }
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Set lens.fn to work the camera by hand, as the game does. pace.v slows everybody down without slowing the camera. */
export const lens = { fn: null }, pace = { v: 1 }, look = { paint: true };
function film(dt) {
  if (lens.fn) { camera.clearViewOffset(); lens.fn(camera, dt, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); cam.cut = true; return; }
  const s = cam.shot; if (!s) return; cam.t += dt; if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); }
  const per = Math.tan(Math.PI / 12) / (H / 2), room = Math.max(200, H - pad.top - pad.bottom);
  let d = Math.max(s.w / (W * per), s.h / (room * per)); if (!still) d *= 1 - Math.min(cam.t, 9) * (s.push ?? .012);
  const look = v(s.look), pos = v(s.from).normalize().multiplyScalar(d).add(look), off = (pad.bottom - pad.top) / 2, k = cam.cut ? 1 : 1 - Math.exp(-dt * 4.5);
  cam.pos.lerp(pos, k); cam.look.lerp(look, k); cam.off += (off - cam.off) * k; cam.cut = false;
  camera.position.copy(cam.pos); camera.lookAt(cam.look); camera.setViewOffset(W, H, 0, cam.off, W, H); camera.updateMatrixWorld();
}

// ---- the restaurant
export const rooms = { rest: new T.Group(), office: new T.Group(), home: new T.Group() };
Object.values(rooms).forEach((r) => { r.visible = false; scene.add(r); });
{
  const S = rooms.rest, z = -2.1, booth = std("#b3244d", { roughness: .6 }), pipe = new T.CapsuleGeometry(.23, 1.05, 6, 16);
  add(S, new T.PlaneGeometry(30, 30), std("#3a1026", { roughness: .45 })).rotation.x = -Math.PI / 2;
  add(S, new T.PlaneGeometry(30, 12), std("#5b1638", { roughness: .95 }), 0, 5, z - .45);
  const rolls = new T.InstancedMesh(pipe, booth, 29), m = new T.Matrix4(); for (let i = 0; i < 29; i++) rolls.setMatrixAt(i, m.makeTranslation((i - 14) * .44, .72, z)); rolls.receiveShadow = true; S.add(rolls);
  add(S, new T.CapsuleGeometry(.09, 14, 6, 12), gold(), 0, 1.5, z + .02).rotation.z = Math.PI / 2;
  for (let i = -3; i <= 3; i++) {
    const g = new T.Group(), f = gold(); g.position.set(i * 1.9 + .95, 2.55, z - .42); S.add(g);
    let r = i * 97 + 1011; const R = () => (r = (r * 16807 + 7) % 2147483647, (r % 1000) / 1000);
    add(g, new T.PlaneGeometry(1.25, 1.9), new T.MeshBasicMaterial({ map: paper(256, 384, (k) => {
      const q = k.createLinearGradient(0, 0, 0, 384); q.addColorStop(0, "#1b2a6b"); q.addColorStop(1, "#7a3b8f"); k.fillStyle = q; k.fillRect(0, 0, 256, 384);
      for (let n = 0; n < 34; n++) { const x = R() * 256, y = 150 + R() * 234, s = 9 + R() * 20, c = ["255,211,107", "255,143,163", "159,216,255", "255,243,201"][n % 4], b = k.createRadialGradient(x, y, 0, x, y, s); k.globalAlpha = .25 + R() * .5; b.addColorStop(0, `rgba(${c},1)`); b.addColorStop(.6, `rgba(${c},1)`); b.addColorStop(1, `rgba(${c},0)`); k.fillStyle = b; k.fillRect(x - s, y - s, s * 2, s * 2); }
    }) })).castShadow = false;
    for (const y of [-.97, .97]) add(g, new T.BoxGeometry(1.35, .06, .06), f, 0, y, 0);
    for (const x of [-.65, 0, .65]) add(g, new T.BoxGeometry(x ? .06 : .035, 1.95, .06), f, x, 0, 0);
  }
}
export const table = new T.Group(), candle = new T.Group(), empties = new T.Group(); rooms.rest.add(table); table.add(candle, empties);
let flame;
{
  add(table, new T.CylinderGeometry(.8, .8, .03, 72), std("#fff1e4", { roughness: .9 }), 0, .6, 0);
  const sk = new T.CylinderGeometry(.8, .88, .6, 144, 1, true), p = sk.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .05 * Math.sin(a * 18) * (.5 - p.getY(i) / .6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } sk.computeVertexNormals();
  add(table, sk, std("#fff1e4", { roughness: .9, side: T.DoubleSide }), 0, .3, 0);
  add(candle, new T.CylinderGeometry(.09, .11, .03, 28), gold(), 0, .015, 0); add(candle, new T.CylinderGeometry(.035, .035, .2, 18), std("#fff2dc", { emissive: "#ff9a3c", emissiveIntensity: .35 }), 0, .13, 0);
  flame = add(candle, new T.SphereGeometry(.03, 14, 14), new T.MeshBasicMaterial({ color: "#ffcf5a" }), 0, .275, 0); flame.scale.y = 1.9; flame.castShadow = false;
  const s = shine("255,170,80", .55, .6), l = new T.PointLight("#ffa552", .45, 3); s.position.y = .28; l.position.y = .36; candle.add(s, l); candle.position.set(0, .615, -.1);
  const seat = std("#b3244d"); // four chairs nobody came to sit on, and the names of who didn't
  for (const [x, z, r] of [[-1.25, -.3, 1.2], [1.25, -.3, -1.2], [-.95, .95, 2.4], [1.05, .95, -2.4]]) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = r; empties.add(g); add(g, new T.CylinderGeometry(.27, .27, .1, 28), seat, 0, .42, 0); add(g, new T.SphereGeometry(.3, 28, 18), seat, 0, .95, -.26).scale.set(1, 1.15, .22);
    for (const a of [-.17, .17]) for (const b of [-.17, .17]) add(g, new T.CylinderGeometry(.018, .018, .42, 8), gold(), a, .2, b);
  }
  for (const [t, x, z, r] of [["The Bank", -.42, .14, .25], ["The Lawyers", .42, .14, -.2], ["The Board", 0, .52, .05]]) { const c = note(t, .36, .19); c.position.set(x, .715, z); c.rotation.set(-.28, r, 0); empties.add(c); }
}
export function note(text, w, h) {
  return Object.assign(new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ side: T.DoubleSide, map: paper(600, 600 * h / w, (g, a, b) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, a, b); g.fillStyle = "#3a1026"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "italic 600 84px Georgia,serif"; g.fillText(text, a / 2, b / 2); }) })), { castShadow: true });
}

// ---- pots
const wall = [new T.Vector2(0, 0), ...new T.SplineCurve([[.1, 0], [.15, .012], [.19, .06], [.202, .13], [.185, .2], [.14, .243], [.135, .255], [.152, .27], [.142, .285], [.125, .275], [.12, .25]].map((p) => new T.Vector2(...p))).getPoints(44)];
export const POTS = ["#ff8fb0", "#f6c445", "#62c6d8"];
export function makePot(col, label) {
  const g = new T.Group(), clay = std(col, { roughness: .28, side: T.DoubleSide }), lid = new T.Group(), fill = {};
  add(g, new T.LatheGeometry(wall, 56), clay);
  add(g, new T.CylinderGeometry(.203, .203, .12, 20, 1, true, -.33, .66), new T.MeshStandardMaterial({ transparent: true, map: paper(128, 128, (x) => { x.fillStyle = "#fff6df"; x.beginPath(); x.roundRect(8, 8, 112, 112, 26); x.fill(); x.fillStyle = "#4a2130"; x.font = "700 84px Georgia,serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label, 64, 69); }) }), 0, .13, 0).castShadow = false;
  add(lid, new T.SphereGeometry(.155, 32, 12, 0, 6.3, 0, 1.2), clay, 0, 0, 0).scale.y = .55; add(lid, new T.SphereGeometry(.035, 18, 12), gold(), 0, .1, 0); lid.position.y = .235; g.add(lid);
  for (const kind of ["honey", "sticky"]) {
    const f = fill[kind] = new T.Group(), goo = std(kind === "honey" ? "#ffab12" : "#7ed321", { roughness: .08, emissive: kind === "honey" ? "#d06a00" : "#2f7d00", emissiveIntensity: .55 }); f.visible = false; g.add(f);
    add(f, new T.SphereGeometry(.128, 30, 12, 0, 6.3, 0, 1.57), goo, 0, .255, 0).scale.y = .35;
    for (const [a, d] of [[.75, .1], [-.9, .14], [.1, .05]]) { const q = new T.Group(); q.rotation.y = a; f.add(q); add(q, new T.CapsuleGeometry(.022, d, 5, 10), goo, 0, .262 - d / 2, .158); }
  }
  const light = shine("255,200,90", .9, 1.1); light.position.y = .35; light.visible = false; g.add(light);
  const pot = { g, lid, light, up: 0, open: 0, lift: 0, raise: 0, inside: "empty", put(k) { pot.inside = k; fill.honey.visible = k === "honey"; fill.sticky.visible = k === "sticky"; }, update(dt) { pot.up += (pot.open - pot.up) * Math.min(1, dt * 7); pot.lift += (pot.raise - pot.lift) * Math.min(1, dt * 9); lid.position.set(pot.up * .2, .235 + pot.up * .42, 0); lid.rotation.z = -pot.up * .8; lid.visible = pot.up < .985; if (pot.home) g.position.y = pot.home.y + pot.lift * .07; } };
  g.userData.pot = pot; return pot;
}
export const pots = POTS.map((c, i) => { const p = makePot(c, "ABC"[i]); p.home = v([(i - 1) * .42, .615, .4]); p.g.position.copy(p.home); p.g.rotation.y = (1 - i) * .12; table.add(p.g); return p; });
export const potsHome = () => pots.forEach((p) => { stuckTo.delete(p); table.add(p.g); p.g.position.copy(p.home); p.g.quaternion.identity(); p.g.rotation.y = (1 - pots.indexOf(p)) * .12; p.g.scale.setScalar(1); p.open = p.up = p.raise = p.lift = 0; p.light.visible = false; p.g.visible = true; });
const stuckTo = new Map(), down = new T.Vector3(0, -1, 0);
/** From now on the pot goes wherever that paw goes. */
export function stick(pot, who) { scene.attach(pot.g); pot.open = pot.up = 1; stuckTo.set(pot, who); }
export const paw = (name, side = "R") => cast[name].bone("Hand_" + side).getWorldPosition(new T.Vector3());
export const unstick = (pot) => stuckTo.delete(pot);
function hold() { for (const [pot, f] of stuckTo) { f.body.updateMatrixWorld(true); const a = f.bone("ForeArm_R").getWorldPosition(new T.Vector3()), h = f.bone("Hand_R").getWorldPosition(new T.Vector3()), d = h.clone().sub(a).normalize(); pot.g.quaternion.setFromUnitVectors(down, d); pot.g.position.copy(h).addScaledVector(d, .17); pot.g.scale.setScalar(.9); } }

// ---- the office
{
  const S = rooms.office; add(S, new T.PlaneGeometry(30, 30), std("#20304f", { roughness: .5 })).rotation.x = -Math.PI / 2; add(S, new T.PlaneGeometry(30, 12), std("#243a66"), 0, 5, -1.9);
  for (let i = -5; i <= 5; i++) add(S, new T.BoxGeometry(.06, 8, .05), std("#35507f"), i * 1.1, 4, -1.87);
  for (let i = 0; i < 7; i++) add(S, new T.BoxGeometry(9, .05, .02), new T.MeshBasicMaterial({ color: "#5f7fc0", transparent: true, opacity: .16 }), 0, 2.2 - i * .28, -1.8).castShadow = false; // light through the blinds
}
// ---- where her clan lives: a street of dark houses, and lamps that haven't worked for years
export const home = { on: 0, want: 0, glass: new T.MeshStandardMaterial({ color: "#5a5570", emissive: "#ffc45a", emissiveIntensity: 0 }), panes: new T.MeshBasicMaterial({ color: "#2a2748" }), halos: [], lights: [] };
{
  const S = rooms.home; add(S, new T.PlaneGeometry(40, 40), std("#2b2747", { roughness: .7 })).rotation.x = -Math.PI / 2;
  add(S, new T.PlaneGeometry(40, 20), new T.MeshBasicMaterial({ map: paper(512, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#0f1233"); g.addColorStop(1, "#4b3a78"); c.fillStyle = g; c.fillRect(0, 0, 512, 256); c.fillStyle = "#fff"; let r = 77; for (let i = 0; i < 90; i++) { r = (r * 16807) % 2147483647; const x = r % 512; r = (r * 16807) % 2147483647; c.globalAlpha = .2 + (r % 70) / 100; c.fillRect(x, r % 190, 1.4, 1.4); } }) }), 0, 6, -6).castShadow = false;
  [["#7c6aa8", -3.2, 2.2], ["#5d6fae", -1.55, 1.7], ["#8a5f93", .1, 2.4], ["#5f7fa8", 1.75, 1.8], ["#7b68ad", 3.3, 2.3]].forEach(([c, x, h], i) => { const m = std(c); add(S, new T.BoxGeometry(1.45, h, 1), m, x, h / 2, -3); const r = add(S, new T.ConeGeometry(1.12, .8, 4), std("#3f3566"), x, h + .4, -3); r.rotation.y = Math.PI / 4; for (const a of [-.32, .32]) for (let y = .7; y < h - .3; y += .68) add(S, new T.PlaneGeometry(.3, .38), home.panes, x + a, y, -2.49).castShadow = false; });
  for (const [x, z] of [[-1.35, -1.1], [1.35, -1.1]]) { add(S, new T.CylinderGeometry(.035, .06, 1.9, 14), std("#3a3358", { metalness: .4 }), x, .95, z); const b = add(S, new T.SphereGeometry(.16, 22, 16), home.glass, x, 2, z); b.castShadow = false; const s = shine("255,205,110", .9, 1.9), l = new T.PointLight("#ffc45a", 0, 6); s.position.set(x, 2, z + .1); l.position.set(x, 1.9, z + .3); s.material.opacity = 0; S.add(s, l); home.halos.push(s); home.lights.push(l); }
}
function homeLight(dt) { home.on += (home.want - home.on) * Math.min(1, dt * 2.2); home.glass.emissiveIntensity = home.on * 2; home.panes.color.set("#2a2748").lerp(new T.Color("#ffd27a"), home.on); home.halos.forEach((h) => { h.material.opacity = home.on; }); home.lights.forEach((l) => { l.intensity = home.on * 3.5; }); }

// The King family's table. Finiboos eat chips the way people eat food, and theirs are empty plates until she brings one home.
export const supper = { fed: new T.Group(), all: new T.Group() };
{
  const S = supper.all; rooms.home.add(S, supper.fed); S.position.set(0, 0, .55); supper.fed.position.copy(S.position);
  add(S, new T.CylinderGeometry(.62, .55, .06, 60), std("#6b4a5e"), 0, .4, 0); add(S, new T.CylinderGeometry(.1, .2, .4, 24), std("#4d3547"), 0, .2, 0);
  for (const [x, z] of [[-.36, .08], [0, .26], [.36, .08]]) { add(S, new T.CylinderGeometry(.15, .1, .02, 40), std("#f3ecff", { roughness: .3 }), x, .44, z); for (const [a, b, r] of [[-.04, 0, .3], [.04, .02, -.4], [0, -.04, 1]]) { const c = add(supper.fed, new T.BoxGeometry(.09, .022, .09), std("#1fb7a8", { emissive: "#48e6d2", emissiveIntensity: .7, roughness: .3 }), x + a, .465 + Math.abs(a) * .3, z + b); c.rotation.set(.12, r, .1); } }
  supper.fed.visible = false;
}
/** A newspaper's front page, held up to the camera. trend: "down" or "up" draws the company's price beside the story. */
export function front(headline, line, trend) {
  const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.9), new T.MeshBasicMaterial({ depthTest: false, transparent: true, map: paper(900, 1140, (c) => {
    c.fillStyle = "#fbf5e6"; c.fillRect(0, 0, 900, 1140); c.fillStyle = c.strokeStyle = "#1d1420"; c.textAlign = "center"; c.font = "700 62px Georgia,serif"; c.fillText("The Finiboo Times", 450, 88); c.lineWidth = 4; for (const y of [112, 124]) { c.beginPath(); c.moveTo(50, y); c.lineTo(850, y); c.stroke(); }
    let big = 150, rows; const wrap = (t, w) => { const o = [""]; for (const x of t.split(" ")) { const n = (o.at(-1) + " " + x).trim(); if (c.measureText(n).width > w && o.at(-1)) o.push(x); else o[o.length - 1] = n; } return o; };
    do { big -= 6; c.font = `900 ${big}px Georgia,serif`; rows = wrap(headline, 800); } while (rows.length > 3 || rows.some((r) => c.measureText(r).width > 800)); let y = 130 + big; for (const r of rows) { c.fillText(r, 450, y); y += big * .98; }
    c.font = "italic 40px Georgia,serif"; y -= big * .4; for (const r of wrap(line, 780)) { c.fillText(r, 450, y); y += 48; }
    const t = y + 4, b = 1090; c.fillStyle = "#efe6cf"; c.fillRect(50, t, 800, b - t); c.strokeStyle = trend === "up" ? "#1a8f5c" : "#d11f3a"; c.lineWidth = 16; c.lineJoin = c.lineCap = "round"; c.beginPath(); const P = [.12, .2, .14, .24, .2, .5, .46, .78, .72, .9]; P.forEach((p, i) => { const q = trend === "up" ? 1 - p : p; c.lineTo(90 + i * 80, t + 20 + q * (b - t - 40)); }); c.stroke(); c.fillStyle = "#1d1420"; c.font = "700 34px Georgia,serif"; c.textAlign = "left"; c.fillText(trend === "up" ? "Jenboo's company today" : "Jeni's company today", 74, trend === "up" ? t + 52 : b - 24);
  }) })); m.renderOrder = 9; m.castShadow = false; return m;
}
// ---- the chip, and letters that carry a secret
export const chip = new T.Group();
{
  const pin = std("#ffd257", { metalness: .7, roughness: .2, emissive: "#a86a00", emissiveIntensity: .4 }), top = new T.MeshStandardMaterial({ roughness: .3, emissive: "#fff", emissiveIntensity: .9 });
  top.map = top.emissiveMap = paper(256, 256, (c) => { c.fillStyle = "#0f3b46"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#48e6d2"; c.lineWidth = 5; for (let i = 0; i < 5; i++) for (const [a, b, x, y] of [[40 + i * 44, 0, 88 + i * 20, 70], [40 + i * 44, 256, 88 + i * 20, 186], [0, 40 + i * 44, 70, 88 + i * 20], [256, 40 + i * 44, 186, 88 + i * 20]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); } const r = c.createRadialGradient(128, 128, 8, 128, 128, 66); r.addColorStop(0, "#fff"); r.addColorStop(.5, "#9ffff0"); r.addColorStop(1, "#1fb7a8"); c.fillStyle = r; c.beginPath(); c.roundRect(74, 74, 108, 108, 24); c.fill(); });
  add(chip, new T.BoxGeometry(.26, .26, .05), std("#0f3b46", { roughness: .3 })); add(chip, new T.PlaneGeometry(.25, .25), top, 0, 0, .027); add(chip, new T.PlaneGeometry(.25, .25), top, 0, 0, -.027).rotation.y = Math.PI;
  for (let i = -2; i <= 2; i++) for (const d of [-1, 1]) { add(chip, new T.BoxGeometry(.05, .022, .02), pin, d * .15, i * .048, 0); add(chip, new T.BoxGeometry(.022, .05, .02), pin, i * .048, d * .15, 0); }
  chip.halo = shine("90,255,230", .7, .95); chip.lamp = new T.PointLight("#5fffe6", .9, 2.2); chip.add(chip.halo, chip.lamp); chip.visible = false; scene.add(chip);
}
const letterSkin = new T.MeshStandardMaterial({ side: T.DoubleSide, emissive: "#fff", emissiveIntensity: .25, map: paper(256, 170, (c) => { c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 256, 170); c.strokeStyle = "#d9b7a6"; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 96); c.lineTo(256, 0); c.stroke(); c.fillStyle = "#e8263c"; c.beginPath(); c.arc(128, 96, 24, 0, 7); c.fill(); }) }), wingSkin = new T.MeshStandardMaterial({ color: "#fff", side: T.DoubleSide, emissive: "#fff", emissiveIntensity: .3 });
export function letter() { const g = new T.Group(); add(g, new T.PlaneGeometry(.3, .2), letterSkin); g.wings = [-1, 1].map((d) => { const w = new T.Group(); w.position.x = d * .15; add(w, new T.CircleGeometry(.12, 16, d > 0 ? 0 : Math.PI / 2, Math.PI / 2), wingSkin, 0, 0, -.01); g.add(w); return w; }); scene.add(g); return g; }

// ---- who's here
export const cast = {};
export async function meet(done) {
  let n = 0; const got = await Promise.all([["Tiara", 7411], ["Jenboo", 7699], ["Montague", 4586], ["Regal", 4432], ["Prince", 1443]].map(async ([name, id]) => { const f = await loadFiniboo(id); done(++n / 5); return [name, f]; }));
  for (const [name, f] of got) { if (name === "Jenboo") spectacles(f); cast[name] = f; f.body.visible = false; scene.add(f.body); }
}
/** The lead wears glasses. Made here, and fixed to its head. */
export function spectacles(f) {
  const g = new T.Group(), m = own(std("#17131d", { roughness: .25, metalness: .3 })), lens = own(new T.MeshStandardMaterial({ color: "#e6f3ff", transparent: true, opacity: .07, roughness: .05, depthWrite: false })), [y, z, x] = SPECS;
  for (const d of [-1, 1]) { const r = add(g, new T.TorusGeometry(.105, .014, 10, 36), m, d * x, 0, 0); r.rotation.y = d * .28; { const q = add(g, new T.CircleGeometry(.1, 30), lens, d * x, 0, 0); q.rotation.y = d * .28; q.renderOrder = 2; q.castShadow = false; } add(g, new T.CapsuleGeometry(.011, .3, 4, 8), m, d * (x + .125), .01, -.17).rotation.x = Math.PI / 2; }
  const b = add(g, new T.TorusGeometry(.05, .012, 8, 20, Math.PI), m, 0, 0, .02); b.scale.y = .6; g.position.set(0, y, z); f.body.updateMatrixWorld(true); f.body.add(g); g.updateMatrixWorld(true); f.bone("Head").attach(g); f.glasses = g;
}
const SPECS = [.905, .475, .19];
export function put(name, at, turn = 0) { const b = cast[name].body; b.visible = !!at; if (at) { b.position.set(...at); b.rotation.set(0, turn, 0); } }
export function room(name) { for (const k in rooms) rooms[k].visible = k === name; const r = name === "rest", h = name === "home"; sky.intensity = r ? 1.5 : h ? .9 : .95; key.intensity = r ? 2.6 : h ? 1.1 : 1.7; rim.intensity = r ? 1.6 : 3.4; sky.color.set(r ? "#ffe3ea" : "#cfe0ff"); }
export function lights(on) { sky.intensity = on ? 1.9 : .5; key.intensity = on ? 3 : .5; rim.intensity = on ? 1.6 : 2.6; }

/** Things that move by themselves while a scene is on: the dance, the key. Set by whoever needs it. */
export const each = { fn: null, air: null };
const ray = new T.Raycaster();
export function potAt(x, y) { ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), camera); let best = null; for (const p of pots) { const b = new T.Box3().setFromObject(p.g.children[0]).expandByScalar(.05); const hit = ray.ray.intersectBox(b, new T.Vector3()); if (hit) { const d = hit.distanceTo(ray.ray.origin); if (!best || d < best.d) best = { d, i: pots.indexOf(p) }; } } return best ? best.i : -1; }
export function onScreen(o) { const p = o.getWorldPosition(new T.Vector3()).project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
let time = 0;
export function frame(dt) {
  time += dt; for (const n in cast) if (cast[n].body.visible) cast[n].update(dt * pace.v);
  each.fn?.(dt, time); each.air?.(dt, time); for (const p of pots) p.update(dt); hold(); homeLight(dt);
  if (flame) flame.scale.set(1, 1.9 + Math.sin(time * 9) * .12, 1);
  film(dt); if (look.skip) return; if (level.n > 1 && ++turn % (level.n > 2 ? 3 : 2) === 0) gl.shadowMap.needsUpdate = true; if (look.paint) paint(gl, scene, camera, dt); else gl.render(scene, camera);
}
export { T, ease, sky, key, rim, std, gold, add, paper, shine, lighten };
