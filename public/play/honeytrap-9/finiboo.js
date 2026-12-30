// Loads a real Finiboo, plays its moves, changes its face and makes its cheeks glow. Cut down from finiboo.js in the Finiboo pack.
import { TextureLoader, AnimationClip, AnimationMixer, CanvasTexture, Color, LoopOnce, LoopRepeat } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import * as Get from "./get.js";
import { MeshoptDecoder } from "./addons/libs/meshopt_decoder_reference.js";

const HERE = new URL(".", import.meta.url).href, kept = new Map();
const loader = new GLTFLoader().register((p) => { p.textureLoader = new TextureLoader(); return { name: "plain-pictures" }; }).setMeshoptDecoder(MeshoptDecoder);
/** on: everybody comes in a lighter copy (who/light), for slow lines and older phones. */
export const slim = { on: false };
export const person = (id) => slim.on ? glb(`who/light/${id}.json`).catch(() => glb(`who/${id}.json`)) : glb(`who/${id}.json`);
const once = (key, get) => { if (!kept.has(key)) kept.set(key, get().catch((e) => { kept.delete(key); throw e; })); return kept.get(key); };
/** The 3D files are kept as text inside .json, because the page's host won't hand out .glb files to everyone. */
export const glb = (path) => once(path, async () => {
  const text = atob((await Get.json(path, !/spy|boss|breathe/.test(path))).glb), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return loader.parseAsync(bytes.buffer, HERE);
});
const faces = {
 "bands": {
  "brows": [
   40,
   128,
   432,
   50
  ],
  "eyes": [
   40,
   176,
   432,
   76
  ],
  "mouth": [
   160,
   234,
   192,
   96
  ]
 },
 "eyes": [
  "own",
  "happy",
  "closed",
  "sleepy",
  "wide",
  "dots",
  "hearts",
  "stars",
  "sad",
  "dizzy",
  "wink"
 ],
 "mouth": [
  "own",
  "open",
  "munch",
  "flat",
  "frown",
  "o",
  "ooh",
  "grin",
  "tongue",
  "wavy"
 ],
 "brows": [
  "none",
  "raised",
  "angry",
  "worried",
  "flat"
 ]
};
// The faces come in the background. If one won't come, they keep the face they were born with.
const sheets = {}, drawn = Promise.all(["brows", "eyes", "mouth"].map(async (n) => { sheets[n] = await Get.picture(`faces/${n}.png`, "image/png"); })), eyesOn = Promise.race([drawn, Get.sleep(9000)]);
// One scratch picture for drawing every face. Phones allow only so much of this kind of memory, so nothing is kept once the graphics chip has its own copy.
const scratch = document.createElement("canvas"), pen = scratch.getContext("2d"); scratch.width = scratch.height = 512;
/** Lets go of a picture's canvas once it's been sent to the graphics chip. */
export const lighten = (t) => { const done = () => { const c = t.image; if (t.keep || !(c instanceof HTMLCanvasElement)) return; c.width = c.height = 0; t.onUpdate = null; }; t.onUpdate = () => { t.onUpdate = null; queueMicrotask(done); }; return t; };
const drop = (m) => { m.dispose(); m.image.width = m.image.height = 0; };
const CHEEKS = [[114, 332], [410, 332]];

export async function loadFiniboo(id) {
  await eyesOn; const body = clone((await person(id)).scene), mixer = new AnimationMixer(body), actions = {};
  let mesh = null, own = null, now = null, turn = 0, shown = "", parts = {}, glow = 0, want = 0, blink = 1 + Math.random() * 3, shut = false; const maps = new Map();
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true;
    if (o.material.name === "faceMesh" && o.material.map) { mesh = o; own = o.material.map; o.material = Object.assign(o.material.clone(), { transparent: true, alphaTest: 0, emissive: new Color("#fff"), emissiveIntensity: 0 }); const base = o.material.onBeforeCompile; o.material.onBeforeCompile = function (s, r) { base.call(this, s, r); s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#ifdef USE_MAP\ndiffuseColor *= texture2D(map, vMapUv, -1.4);\n#endif"); }; o.material.customProgramCacheKey = () => "crispface"; }
  });
  async function play(move, { once: just = false, speed = 1, fade = 0.3 } = {}) {
    const mine = ++turn, src = (await glb(`moves/${move}.json`).catch(() => glb("moves/custom_breathe.json"))).animations[0];
    if (mine !== turn) return;
    const next = actions[move] ??= mixer.clipAction(new AnimationClip(move, src.duration, src.tracks.filter((t) => body.getObjectByName(t.name.slice(0, t.name.lastIndexOf("."))))));
    if (next === now && !just) return;
    next.reset().setLoop(just ? LoopOnce : LoopRepeat, Infinity); next.clampWhenFinished = true; next.timeScale = speed; next.play();
    if (now && now !== next) next.crossFadeFrom(now, fade);
    now = next;
  }
  function paint() {
    const step = Math.round(glow * 5), key = JSON.stringify(parts) + step + (shut ? "shut" : "");
    if (key === shown || !mesh) return;
    shown = key; const wear = (map) => { const m = mesh.material, first = m.map === own || !m.emissiveMap; m.map = m.emissiveMap = map; m.emissiveIntensity = step * .11; if (first) m.needsUpdate = true; };
    if (maps.has(key)) { const m = maps.get(key); maps.delete(key); maps.set(key, m); return wear(m); }
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 1024; g.scale(2, 2); g.imageSmoothingEnabled = false;
    if (step) for (const [x, y] of CHEEKS) { const r = g.createRadialGradient(x, y, 20, x, y, 92); r.addColorStop(0, `rgba(255,40,70,${step * .19})`); r.addColorStop(1, "rgba(255,40,70,0)"); g.fillStyle = r; g.fillRect(x - 96, y - 96, 192, 192); }
    const f = scratch, h = pen; h.globalCompositeOperation = "source-over"; h.clearRect(0, 0, 512, 512); h.drawImage(own.image, 0, 0, 512, 512);
    const all = shut ? { ...parts, eyes: "closed" } : parts; for (const part in all) { const n = Math.max(0, faces[part].indexOf(all[part])), [x, y, w, k] = faces.bands[part]; if (!n || !sheets[part]) continue; h.clearRect(x, y, w, k); h.drawImage(sheets[part], 0, n * k, w, k, x, y, w, k); if (part === "eyes" && all.eyes === "sad") for (const q of [82, 344]) { h.fillStyle = "#2f8fe8"; h.fillRect(x + q, y + 46, 18, 27); h.fillStyle = "#a9e0ff"; h.fillRect(x + q + 4, y + 50, 9, 14); } }
    if (step) { h.globalCompositeOperation = "source-atop"; h.fillStyle = `rgba(255,25,65,${step * .2})`; for (const [x, y] of CHEEKS) h.fillRect(x - 58, y - 35, 116, 72); }
    g.drawImage(f, 0, 0);
    const map = lighten(new CanvasTexture(c)); map.flipY = own.flipY; map.colorSpace = own.colorSpace; map.anisotropy = 8;
    wear(map); maps.set(key, map); if (maps.size > 3) { const [k, m] = maps.entries().next().value; maps.delete(k); drop(m); }
  }
  /** Off the stage: hands back every face it drew. The next frame it's on, it draws the one it needs. */
  function rest() { if (!maps.size) return; for (const m of maps.values()) drop(m); maps.clear(); mesh.material.map = mesh.material.emissiveMap = own; shown = ""; }
  await play("custom_breathe", { fade: 0 }); mixer.update(Math.random());
  const api = { id, body, play, rest, face: (p = {}) => { parts = p; paint(); }, glow: (on, now) => { want = on ? 1 : 0; if (now) glow = want; }, bone: (n) => body.getObjectByName("Fin_Bone_" + n),
    update(dt) { mixer.update(dt); if (!shown) paint(); blink -= dt; if (blink < 0) { shut = !shut && [undefined, "own", "dots", "wide"].includes(parts.eyes) && !api.still; blink = shut ? .12 : Math.random() < .2 ? .16 : 2 + Math.random() * 3.6; paint(); } if (glow !== want) { glow += Math.sign(want - glow) * Math.min(Math.abs(want - glow), dt * 3.2); paint(); } } };
  return api;
}
