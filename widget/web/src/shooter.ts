/** Takes the widget's pictures. Home screen widgets can't show 3D, so each Fini poses here, a few frames per mood,
 *  while you're doing something else. */
import { AnimationMixer, CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { LOOP } from "./clips";
import { finiBody, measure, move, wear } from "./models";
import { call, framesTaken, type Mood } from "./native";
import { snap, studio } from "./studio";

const FRAMES = 8, SIZE = 400;
const MOODS = Object.keys(LOOP) as (Mood | "love")[];
const breathe = () => new Promise((r) => setTimeout(r, 30));
let touched = 0;
for (const e of ["pointerdown", "pointermove", "pointerup"]) addEventListener(e, () => { touched = performance.now(); }, { capture: true, passive: true });
/** Whoever is playing comes first: wait until their finger has been still a moment, and rest twice as long as a photo takes. */
async function giveWay(took: number) {
  await new Promise((r) => setTimeout(r, Math.max(30, Math.min(took * 2, 1500))));
  while (performance.now() - touched < 700) await breathe();
}
let queue: Promise<void> = Promise.resolve();

/** Photographs these Finis in order, skipping any already done. Safe to call as often as you like. */
export function photograph(finis: number[], onDone?: () => void) {
  queue = queue.then(async () => {
    const todo = finis.filter((id) => MOODS.some((m) => framesTaken(id, m) < FRAMES));
    if (todo.length) await studio();
    for (const id of todo) await pose(id).catch((e) => console.warn("photo", id, e));
    onDone?.();
  });
  return queue;
}

async function pose(id: number) {
  const scene = new Scene(), body = await finiBody(id), mixer = new AnimationMixer(body);
  const key = new DirectionalLight("#fff6e8", 1.95), rim = new DirectionalLight("#bfe0ff", 1.1);
  key.position.set(-3, 6.5, 6);
  rim.position.set(4.5, 3.2, -3.5);
  const shade = shadow();
  scene.add(body, key, rim, new HemisphereLight("#eef6ff", "#f7e1d4", 1.3), shade);

  // Frame it once, from a calm pose, so it doesn't jump about between moods. Leave headroom for hops.
  mixer.clipAction(await move(LOOP.happy.clip)).play();
  mixer.setTime(LOOP.happy.from);
  const box = measure(body), size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3());
  const view = Math.max(size.y * 1.16, size.x * 1.06);
  const cam = new OrthographicCamera(-view / 2, view / 2, view / 2, -view / 2, 0.1, 20);
  cam.position.set(mid.x + 0.5, box.min.y + view * 0.46 + 0.35, 6);
  cam.lookAt(mid.x, box.min.y + view * 0.46, 0);

  for (const mood of MOODS) {
    if (framesTaken(id, mood) >= FRAMES) continue;
    const { clip, from, length } = LOOP[mood];
    mixer.stopAllAction();
    mixer.clipAction(await move(clip)).reset().play();
    for (let tries = 0; !wear(body, mood) && tries < 60; tries++) await breathe();
    for (let i = 0; i < FRAMES; i++) {
      const began = performance.now();
      mixer.setTime(from + (length * i) / FRAMES);
      const photo = snap(scene, cam, SIZE), blob = await new Promise<Blob | null>((ok) => photo.toBlob(ok, "image/webp", 0.86));
      if (!blob) throw new Error("no picture");
      await call("frame", { fini: id, mood, i, data: await base64(blob) });
      await giveWay(performance.now() - began);
    }
  }
}

function shadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!, l = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  l.addColorStop(0, "rgba(35,70,80,.5)");
  l.addColorStop(1, "rgba(35,70,80,0)");
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(1.7, 1), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2 + 0.35; // tipped towards the camera, which looks almost straight ahead
  m.position.y = 0.01;
  return m;
}

const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const f = new FileReader();
  f.onload = () => ok(String(f.result).split(",")[1]);
  f.onerror = () => no(f.error);
  f.readAsDataURL(b);
});
