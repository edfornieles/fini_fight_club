/** Takes the widget's pictures. Home screen widgets can't show 3D, so each Fini poses here, a few frames per pose,
 *  while you're doing something else. */
import { sunlit } from "../../../src/lib/finiToon";
import { AnimationMixer, Box3, CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { LOOP } from "./clips";
import { type FaceName, finiBody, measure, move, wear } from "./models";
import { makeFind } from "./finds";
import { call, framesTaken } from "./native";
import { type Dressed, dress, isPose, type Pose, POSES } from "./props";
import { posesOf } from "./sources";
import { snap, studio } from "./studio";
import type { FindId } from "./trips";

export const FRAMES = 8, SIZE = 400;
export type Shot = Pose | "happy" | "calm";
/** What every Fini needs, whatever it is linked to. */
export const ALWAYS: Shot[] = ["happy", "eat", "love", "asleep", "sulk", "calm"];
export const TRAVEL: Shot[] = ["parcel", "packed"];
export const ALBUM: Shot[] = ["happy", "calm", ...(Object.keys(POSES) as Pose[])];

const breathe = () => new Promise((r) => setTimeout(r, 30));
let touched = 0;
for (const e of ["pointerdown", "pointermove", "pointerup"]) addEventListener(e, () => { touched = performance.now(); }, { capture: true, passive: true });
/** Whoever is playing comes first: wait until their finger has been still a moment, and rest twice as long as a photo takes. */
async function giveWay(took: number) {
  await new Promise((r) => setTimeout(r, Math.max(30, Math.min(took * 2, 1500))));
  while (performance.now() - touched < 700) await breathe();
}
let queue: Promise<void> = Promise.resolve(), asked = 0;

export type Sitter = { fini: number; source: string; now?: string; /** Goes on outings, so it needs a suitcase and a parcel. */ travels?: boolean; /** Watches the weather in a city, so it needs a newspaper. */ city?: boolean };
/** Whose models are on this phone. Asks the app (MainActivity.java); anywhere else, everybody's are. */
const here = () => fetch("/here.json").then((r) => (r.ok ? (r.json() as Promise<number[]>) : null)).then((ids) => ids && new Set(ids)).catch(() => null);
/** Photographs these Finis in order, skipping any already done. The first two are the ones being looked at and the favourite:
 *  the rest wait until they are on this phone, because somebody may own hundreds and a model is a few megabytes.  Safe to call as often as you like: a newer list takes over
 *  from an older one, so the pose the weather has just changed to comes first. */
export function photograph(sitters: Sitter[], onDone?: () => void) {
  const mine = ++asked, stop = () => mine !== asked;
  queue = queue.then(async () => {
    const shots = ({ source, now, travels, city }: Sitter) => [...new Set([...(now && isPose(now) ? [now] : []), "happy", ...(travels ? TRAVEL : []), ...(city ? ["paper"] : []), ...ALWAYS, ...posesOf(source)])] as Shot[];
    // Everyone gets one good picture before anyone gets a whole album.
    const kept = await here();
    sitters = sitters.filter((s, i) => i < 2 || !kept || kept.has(s.fini));
    const rounds = [...sitters.map((s) => ({ ...s, take: shots(s).slice(0, 2) })), ...sitters.map((s) => ({ ...s, take: shots(s) }))];
    for (const { fini, take } of rounds) {
      const todo = take.filter((s) => framesTaken(fini, s) < FRAMES || !taken.has(`${fini}/${s}`));
      if (stop()) return;
      if (!todo.length) continue;
      await studio();
      await album(fini, todo, stop).catch((e) => console.warn("photo", fini, e));
      onDone?.();
    }
  });
  return queue;
}

/** Raise this when the pictures should look different. Phones take theirs again, and show the old ones until each new one is ready. */
const LOOK = "2", SEEN = "look";
const taken = new Set<string>((() => { try { const k = JSON.parse(localStorage.getItem(SEEN) ?? "{}"); return k.look === LOOK ? k.taken : []; } catch { return []; } })());
function took(fini: number, shot: Shot) {
  taken.add(`${fini}/${shot}`);
  try { localStorage.setItem(SEEN, JSON.stringify({ look: LOOK, taken: [...taken] })); } catch { /* it takes them again next time */ }
}

async function album(fini: number, shots: Shot[], stop: () => boolean) {
  const s = await sitting(fini);
  for (const shot of shots) {
    if (stop()) return;
    await s.pose(shot);
    for (let i = 0; i < FRAMES; i++) {
      const began = performance.now(), photo = s.shoot(i), blob = await new Promise<Blob | null>((ok) => photo.toBlob(ok, "image/webp", 0.86));
      if (!blob) throw new Error("no picture");
      await call("frame", { fini, mood: shot, i, data: await base64(blob) });
      await giveWay(performance.now() - began);
    }
    took(fini, shot);
  }
}

/** The things about the place, one picture each. They are filed under Fini 0. */
export function photographFinds(ids: FindId[], onDone?: () => void) {
  queue = queue.then(async () => {
    const todo = ids.filter((id) => !framesTaken(0, id));
    for (const id of todo) {
      const photo = await findPhoto(id, 240), blob = await new Promise<Blob | null>((ok) => photo.toBlob(ok, "image/webp", 0.86));
      if (blob) await call("frame", { fini: 0, mood: id, i: 0, data: await base64(blob) }).catch(() => {});
      await giveWay(60);
    }
    if (todo.length) onDone?.();
  });
  return queue;
}

/** One Fini in front of the camera. */
export async function sitting(fini: number) {
  const scene = new Scene(), body = await finiBody(fini), mixer = new AnimationMixer(body);
  const key = new DirectionalLight("#fff6e8", 1.95), rim = new DirectionalLight("#bfe0ff", 1.1);
  key.position.set(-3, 6.5, 6);
  rim.position.set(4.5, 3.2, -3.5);
  scene.add(body, key, rim, new HemisphereLight("#eef6ff", "#f7e1d4", 1.3), shadow());
  const play = async (clip: string, at: number) => {
    mixer.stopAllAction();
    mixer.clipAction(await move(clip)).reset().play();
    mixer.setTime(at);
  };
  // Frame it once, from a calm pose, so it doesn't jump about between pictures. Leave headroom for hops.
  await play(LOOP.happy.clip, LOOP.happy.from);
  const box = measure(body), size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3()), own = Math.max(size.y * 1.16, size.x * 1.06), cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20), all = new Box3();
  let things: Dressed | null = null, loop = LOOP.happy;
  return {
    async pose(shot: Shot) {
      things?.off();
      const p = isPose(shot) ? POSES[shot] : null, face: FaceName = p ? p.face : (shot as FaceName);
      loop = p ? Object.values(LOOP).find((l) => l.clip === p.clip)! : LOOP[shot as "happy"];
      await play(loop.clip, loop.from);
      things = isPose(shot) ? dress(body, shot) : null;
      wear(body, face);
      // Room for whatever it is holding.
      all.copy(box);
      if (loop === LOOP.asleep) all.union(measure(body)); // lying down is wider
      if (things) { things.tick(0.25, 0); all.expandByObject(things.things); }
      const top = all.max.y - Math.min(0, box.min.y), wide = all.max.x - all.min.x, view = Math.max(own, top * 1.05, wide * 1.04);
      const x = Math.max(all.max.x - view * 0.49, Math.min(all.min.x + view * 0.49, mid.x)); // only as far off-centre as it must be
      Object.assign(cam, { left: -view / 2, right: view / 2, top: view / 2, bottom: -view / 2 });
      cam.position.set(x + 0.5, box.min.y + view * 0.46 + 0.35, 6);
      cam.lookAt(x, box.min.y + view * 0.46, 0);
      cam.updateProjectionMatrix();
    },
    shoot(i: number, turn = 0) {
      mixer.setTime(loop.from + (loop.length * i) / FRAMES);
      body.rotation.y = turn;
      things?.tick(i / FRAMES, i / FRAMES);
      // The widget colours its pictures for the hour, so they are all taken in the same daylight.
      const { sun, sunColour, grass } = sunlit, was = [sun.value, grass.value], colour = sunColour.value.getHex();
      [sun.value, grass.value] = [0.85, 0.5];
      sunColour.value.set("#ffe2a0");
      const photo = snap(scene, cam, SIZE);
      [sun.value, grass.value] = was;
      sunColour.value.setHex(colour);
      return photo;
    },
  };
}

/** One thing a Fini brought home, for the widget and the list. */
export async function findPhoto(id: FindId, size = SIZE) {
  const scene = new Scene(), { object, tick } = makeFind(id), key = new DirectionalLight("#fff6e8", 1.95), box = new Box3(), under = shadow();
  await studio();
  key.position.set(-3, 6.5, 6);
  tick(0.1);
  object.rotation.y = -0.3;
  scene.add(object, key, new HemisphereLight("#eef6ff", "#f7e1d4", 1.3), under);
  box.setFromObject(object);
  const s = box.getSize(new Vector3()), c = box.getCenter(new Vector3()), v = Math.max(s.x, s.y + s.z * 0.33) * 1.1, cam = new OrthographicCamera(-v / 2, v / 2, v / 2, -v / 2, 0.1, 20);
  under.scale.setScalar((v * 0.96) / 1.7); // all of it in the picture
  under.position.x = c.x;
  cam.position.set(c.x, box.min.y - s.z * 0.15 + v * 0.46 + 1.9, 6);
  cam.lookAt(c.x, box.min.y - s.z * 0.15 + v * 0.46, 0);
  return snap(scene, cam, size);
}

function shadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!, l = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  l.addColorStop(0, "rgba(24,66,58,.68)");
  l.addColorStop(1, "rgba(35,70,80,0)");
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(1.7, 0.5), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2 + 0.35; // tipped towards the camera, which looks almost straight ahead, and shallow enough to fit under its feet
  m.position.y = 0.01;
  return m;
}

const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const f = new FileReader();
  f.onload = () => ok(String(f.result).split(",")[1]);
  f.onerror = () => no(f.error);
  f.readAsDataURL(b);
});
