/** Little stills for the collection, kept while the app is open. */
import { AnimationMixer, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3 } from "three";
import { LOOP } from "./clips";
import { finiBody, measure, move, wear } from "./models";
import { snap, studio } from "./studio";

const kept = new Map<number, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

export function portrait(id: number): Promise<string> {
  let p = kept.get(id);
  if (!p) {
    p = queue.then(() => take(id));
    queue = p.catch(() => {});
    p.catch(() => kept.delete(id));
    kept.set(id, p);
  }
  return p;
}
async function take(id: number) {
  await studio();
  const scene = new Scene(), body = await finiBody(id), mixer = new AnimationMixer(body), sun = new DirectionalLight("#fff6e8", 1.95);
  sun.position.set(-3, 6.5, 6);
  scene.add(body, sun, new HemisphereLight("#eef6ff", "#f7e1d4", 1.3));
  mixer.clipAction(await move(LOOP.happy.clip)).play();
  mixer.setTime(LOOP.happy.from);
  for (let i = 0; !wear(body, "happy") && i < 40; i++) await new Promise((r) => setTimeout(r, 30));
  const box = measure(body), s = box.getSize(new Vector3()), m = box.getCenter(new Vector3()), v = Math.max(s.x, s.y) * 1.08;
  const cam = new OrthographicCamera(-v / 2, v / 2, v / 2, -v / 2, 0.1, 20);
  cam.position.set(m.x + 1.2, m.y + 0.5, 6);
  cam.lookAt(m);
  return snap(scene, cam, 220).toDataURL("image/webp", 0.88);
}
