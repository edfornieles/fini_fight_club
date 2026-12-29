/**
 * Finiboos for three.js, in one small file. Change anything you like.
 *
 *   const twix = await loadFiniboo("Twix");        // any name or number in finiboos.json
 *   scene.add(twix.body);                          // stands on the floor, about 1.5 units tall without a hat
 *   await twix.play("custom_walk");                // any file in moves/, without "fin_" and ".glb"
 *   await twix.play("custom_eat", { once: true }); // waits until it's done, then goes back to what it was doing
 *   twix.face({ eyes: "hearts", mouth: "grin" });  // face() alone puts its own face back
 *   twix.card.stats.speed                          // the same numbers as on its card, 0 to 99 (health goes to 120)
 *   twix.update(seconds);                          // once a frame
 */
import { AnimationClip, AnimationMixer, CanvasTexture, LoopOnce, LoopRepeat } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

/** The pack comes with 28 Finiboos in 3D. Ask for any of the others and it comes from here, so you need to be online.
 *  Before you publish a game, save the ones it uses into characters-small/. Then nothing depends on this address. */
const ONLINE = "https://raw.githubusercontent.com/edfornieles/finiboo-pack/everyone-small/";

const HERE = new URL(".", import.meta.url).href;
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(`${HERE}lib/draco/`));
const kept = new Map();
/** Each file is fetched once, however many times you ask for it. */
const once = (key, get) => {
  if (!kept.has(key)) kept.set(key, get().catch((e) => { kept.delete(key); throw e; }));
  return kept.get(key);
};
const json = (path) => once(path, async () => (await fetch(HERE + path)).json());
const glb = (path) => once(path, () => loader.loadAsync(HERE + path));
/** Everything in things/: food, race cars, stars, trees and more. */
export const allThings = () => once("things", async () => (await fetch(HERE + "things.json")).json());
/** A thing by its name or id, to put in your scene: `scene.add(await loadThing("Race car"))`. It stands on the floor. */
export async function loadThing(who) {
  const card = (await allThings()).find((t) => t.id === who || t.name.toLowerCase() === String(who).toLowerCase());
  if (!card) throw new Error(`There's nothing called ${who}. Every name is in things.json.`);
  return (await glb(card.model)).scene.clone();
}
const model = (path) => once(`model ${path}`, () => glb(path).catch(() => loader.loadAsync(ONLINE + path)));
const picture = (path) => once(path, async () => { const i = new Image(); i.src = HERE + path; await i.decode(); return i; });

/** Everything on everybody's cards: name, clan, elements, stats, power, words. */
export const allCards = async () => (await json("finiboos.json")).finiboos;
/** Everyone with a 3D model: a thousand and more. */
export const everyone = async () => (await allCards()).filter((c) => c.model);
/** The 28 whose models come with the pack, for when you're offline. */
export const inThisPack = async () => (await allCards()).filter((c) => c.first);

/** How good one is at what your game asks for, 0 to 1. A race might ask for { speed: 3, luck: 1 }. */
export function rate(card, asks) {
  let sum = 0, all = 0;
  for (const [stat, share] of Object.entries(asks)) { sum += (card.stats[stat] / (stat === "health" ? 120 : 99)) * share; all += share; }
  return all ? sum / all : 0;
}

export async function loadFiniboo(who) {
  const card = (await allCards()).find((c) => c.name === who || c.id === Number(who));
  if (!card) throw new Error(`Nobody is called ${who}. Every name is in finiboos.json.`);
  if (!card.model) throw new Error(`${card.name} has no 3D model yet, only a picture.`);
  const file = await model(card.small).catch(() => { throw new Error(`${card.name} didn't load. It isn't in characters-small/, so you need to be online.`); });
  const body = clone(file.scene), mixer = new AnimationMixer(body);
  const faces = await json("faces/expressions.json"), sheets = { brows: await picture("faces/brows.png"), eyes: await picture("faces/eyes.png"), mouth: await picture("faces/mouth.png") };
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });

  /** Some files also carry the handles used to make the move. The body doesn't have those. */
  const fetchMove = async (move) => {
    const whole = (await glb(`moves/fin_${move}.glb`)).animations[0];
    return once(`${body.uuid} ${move}`, async () => new AnimationClip(whole.name, whole.duration, whole.tracks.filter((t) => body.getObjectByName(t.name.slice(0, t.name.lastIndexOf("."))))));
  };
  let now = null, asked = {}, shown = "", turn = 0;
  const bones = { eyes: "EyeL_Ctrl", mouth: "Mouth_Ctrl", brows: "EyeBrow_L_Ctrl" };
  for (const part in bones) bones[part] = body.getObjectByName(bones[part]);

  /** Many moves carry their own faces, tucked into the size of three small bones. A face you ask for wins over those. */
  function paint() {
    const want = {};
    for (const part in bones) want[part] = part in asked ? Math.max(0, faces[part].indexOf(asked[part])) : Math.max(0, Math.round(((bones[part]?.scale.x ?? 1) - 1) * 10));
    const key = `${want.brows}.${want.eyes}.${want.mouth}`;
    if (key === shown) return;
    shown = key;
    body.traverse((o) => {
      if (!o.isMesh || o.material.name !== "faceMesh" || !(o.userData.ownFace ?? o.material.map)) return;
      if (!o.userData.ownFace) { o.userData.ownFace = o.material.map; o.material = o.material.clone(); }
      const own = o.userData.ownFace;
      if (o.material.map !== own) o.material.map.dispose();
      if (key === "0.0.0") { o.material.map = own; return; }
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = own.image.width; c.height = own.image.height;
      g.drawImage(own.image, 0, 0);
      g.scale(c.width / 512, c.height / 512);
      g.imageSmoothingEnabled = false;
      for (const part in want) if (want[part]) {
        const [x, y, w, h] = faces.bands[part];
        g.clearRect(x, y, w, h);
        g.drawImage(sheets[part], 0, want[part] * h, w, h, x, y, w, h);
      }
      const map = new CanvasTexture(c);
      map.flipY = own.flipY; map.colorSpace = own.colorSpace;
      o.material.map = map;
    });
  }

  let base = null; // the move that goes round and round, to come back to after a one-off
  async function play(move, { once: justOnce = false, speed = 1, fade = 0.2 } = {}) {
    const mine = ++turn, clip = await fetchMove(move);
    if (mine !== turn) return; // something else was asked for while this one loaded
    const next = mixer.clipAction(clip);
    if (!justOnce && next === now) { next.timeScale = speed; return; }
    start(next, justOnce, speed, fade);
    if (!justOnce) { base = next; return; }
    await new Promise((done) => {
      const check = () => { if (mine === turn && next.isRunning()) return; mixer.removeEventListener("loop", check); mixer.removeEventListener("finished", check); done(); };
      mixer.addEventListener("loop", check);
      mixer.addEventListener("finished", check);
    });
    if (mine === turn && base && base !== next) start(base, false, base.timeScale, fade);
  }
  function start(next, justOnce, speed, fade) {
    const before = now;
    next.reset().setLoop(justOnce ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = speed;
    next.play();
    if (before && before !== next) next.crossFadeFrom(before, fade);
    now = next;
  }
  const finiboo = { body, card, play, face: (parts = {}) => { asked = parts; }, update: (seconds) => { mixer.update(seconds); paint(); } };
  await play("custom_breathe", { fade: 0 });
  finiboo.update(0);
  return finiboo;
}
