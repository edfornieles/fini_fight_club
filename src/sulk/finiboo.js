// Loads a real Finiboo and plays its moves. The same models, mends and files as the rest of the website.
import { ReplaceStencilOp, AnimationClip, AnimationMixer, CanvasTexture, LoopOnce, LoopRepeat, NearestFilter } from "three";
import { DRACOLoader, GLTFLoader, MeshoptDecoder, SkeletonUtils } from "three-stdlib";
import { finiModelUrl } from "../lib/finiAssets";
import { hideGlazeShell } from "../lib/finiToon";
import { mendPaint } from "../lib/mendPaint";
import { mendTies } from "../lib/mendTies";
import faces from "./faces/expressions.json";
import brows from "./faces/brows.png";
import eyes from "./faces/eyes.png";
import mouth from "./faces/mouth.png";

const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.5/")).setMeshoptDecoder(typeof MeshoptDecoder === "function" ? MeshoptDecoder() : MeshoptDecoder), kept = new Map();
const once = (key, get) => { if (!kept.has(key)) kept.set(key, get().catch((e) => { kept.delete(key); throw e; })); return kept.get(key); };
// The store sometimes gives no answer the first time, so ask up to three times.
const ask = (url, left = 2) => loader.loadAsync(url).catch(async (e) => { if (!left) throw e; await new Promise((done) => setTimeout(done, 700)); return ask(url, left - 1); });
const glb = (url) => once(url, () => ask(url));
const MOVE = { breathe: "fin_custom_breathe", throw: "fin_custom_catch_throw", hello: "fin_happy_jumpwave", cry: "fin_raincrying", mope: "fin_mope", dance: "fin_dance" };
const picture = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; }, sheets = {};
const drawn = Promise.all(Object.entries({ brows, eyes, mouth }).map(async ([part, src]) => { sheets[part] = await picture(src); }));

/** Draws eyes, brows and a mouth onto a 512 face. */
function drawFace(g, parts) {
  g.imageSmoothingEnabled = false;
  for (const part in parts) {
    const n = Math.max(0, faces[part].indexOf(parts[part])), [x, y, w, h] = faces.bands[part];
    if (!n) continue;
    g.clearRect(x, y, w, h);
    g.drawImage(sheets[part], 0, n * h, w, h, x, y, w, h);
  }
}

/** `place` (0 to 7) marks every dot this Finiboo covers, so that other Finiboos' clouds can keep off it. */
export async function loadFiniboo(id, place = 0) {
  await drawn;
  const body = SkeletonUtils.clone((await glb(finiModelUrl(id))).scene); mendTies(body); mendPaint(body, id); hideGlazeShell(body);
  const mixer = new AnimationMixer(body), actions = {};
  let faceMesh = null, own = null, now = null, turn = 0, shown = "";
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const bare = o.material; o.material = Object.assign(bare.clone(), { stencilWrite: true, stencilRef: 1 << place, stencilZPass: ReplaceStencilOp });
    if (o.material.name === "faceMesh" && o.material.map) { own = o.material.map; faceMesh = o; }
  });
  async function play(move, { justOnce = false, speed = 1, fade = 0.25 } = {}) {
    const mine = ++turn, clips = (await glb(`/anim/${MOVE[move]}.glb`)).animations, src = clips.find((c) => c.name === MOVE[move]) ?? clips[0];
    if (mine !== turn) return;
    const next = actions[move] ??= mixer.clipAction(new AnimationClip(move, src.duration, src.tracks.filter((t) => body.getObjectByName(t.name.slice(0, t.name.lastIndexOf("."))))));
    if (next === now && !justOnce) return;
    next.reset().setLoop(justOnce ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = speed;
    next.play();
    if (now && now !== next) next.crossFadeFrom(now, fade);
    now = next;
  }
  function face(parts = {}) {
    const key = JSON.stringify(parts);
    if (key === shown || !faceMesh) return;
    shown = key;
    if (faceMesh.material.map !== own) faceMesh.material.map.dispose();
    if (key === "{}") { faceMesh.material.map = own; return; }
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = 512;
    g.drawImage(own.image, 0, 0, 512, 512);
    drawFace(g, parts);
    const map = new CanvasTexture(c);
    map.flipY = own.flipY; map.colorSpace = own.colorSpace; map.magFilter = NearestFilter;
    faceMesh.material.map = map;
  }
  await play("breathe", { fade: 0 });
  mixer.update(0);
  return { body, play, face, update: (dt) => mixer.update(dt) };
}
