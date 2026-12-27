/** For working on the looks: every face up close (`?look=faces&finis=1077,1068`), every pose as the widget shows it
 *  (`?look=poses&only=rain,win&turn=0.6`), or everything it can bring home (`?look=finds`). Never reached in the app. */
import { AnimationMixer, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3, WebGLRenderer } from "three";
import { LOOP } from "./clips";
import { FACES, finiBody, measure, move, wear } from "./models";
import { ALBUM, findPhoto, sitting } from "./shooter";
import { openStudio, snap } from "./studio";
import { FIND_IDS } from "./trips";

export async function look() {
  const p = new URLSearchParams(location.search), finis = (p.get("finis") ?? "1077").split(",").map(Number), only = p.get("only")?.split(",");
  const r = new WebGLRenderer({ antialias: true, alpha: true });
  r.setSize(480, 480);
  openStudio(r);
  document.body.innerHTML = '<div style="position:absolute;inset:0;display:flex;flex-wrap:wrap;align-content:flex-start;background:#9cc3cf;font:600 14px sans-serif;overflow:auto"></div>';
  const show = (name: string, c: HTMLCanvasElement) => {
    const f = document.createElement("figure");
    c.style.cssText = "width:240px;display:block";
    f.style.margin = "0";
    f.append(c, name);
    document.body.firstElementChild!.append(f);
  };
  if (p.get("look") === "finds") {
    for (const f of FIND_IDS.filter((x) => !only || only.includes(x))) show(f, await findPhoto(f));
    document.body.dataset.done = "1";
    return;
  }
  let i = 0;
  if (p.get("look") === "poses") {
    for (const pose of ALBUM.filter((f) => !only || only.includes(f))) for (const id of p.has("only") ? finis : [finis[i++ % finis.length]]) {
      const s = await sitting(id);
      await s.pose(pose);
      show(`${pose} ${id}`, s.shoot(Number(p.get("frame") ?? 3), Number(p.get("turn") ?? 0)));
    }
    document.body.dataset.done = "1";
    return;
  }
  for (const face of FACES.filter((f) => !only || only.includes(f))) {
    const id = finis[i++ % finis.length], body = await finiBody(id), scene = new Scene(), mixer = new AnimationMixer(body), sun = new DirectionalLight("#fff6e8", 1.95), at = new Vector3();
    sun.position.set(-3, 6.5, 6);
    scene.add(body, sun, new HemisphereLight("#eef6ff", "#f7e1d4", 1.3));
    mixer.clipAction(await move(LOOP.happy.clip)).play();
    mixer.setTime(LOOP.happy.from);
    wear(body, face);
    measure(body);
    body.getObjectByName("Fin_Bone_Neck")!.getWorldPosition(at);
    const v = 1.25, cam = new OrthographicCamera(-v / 2, v / 2, v / 2, -v / 2, 0.1, 30);
    cam.position.set(at.x + 0.9, at.y + 0.6, 8);
    cam.lookAt(at.x, at.y + 0.3, 0);
    show(`${face} ${id}`, snap(scene, cam, 480));
  }
  document.body.dataset.done = "1";
}
