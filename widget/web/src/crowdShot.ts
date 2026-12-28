/** Photographs every Finiboo for the football terrace: paws up, standing, and glum, in one sheet. Run by widget/scripts/crowd.mjs,
 *  never reached in the app. The layout is SHEET in football/Crowd.tsx. */
import { AmbientLight, AnimationMixer, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { POSES_DOWN, SHEET } from "../../../src/components/three/football/Crowd";
import { firstThirty } from "../../../src/game/run/roster";
import { MOOD_CLIP, SCARF } from "./clips";
import { type FaceName, finiBody, fit, measure, move, wear } from "./models";

const STANDS: { clip: string; at: number; face: FaceName }[] = [{ clip: SCARF.clip, at: 2.9, face: "laugh" }, { clip: MOOD_CLIP.happy, at: 0.4, face: "smile" }, { clip: MOOD_CLIP.sad, at: 1, face: "sad" }];
declare global { interface Window { __crowd?: Promise<string> } }

export function crowdShot() {
  window.__crowd = (async () => {
    const { across, down, cell, view, foot } = SHEET, big = cell * 2, sheet = Object.assign(document.createElement("canvas"), { width: across * cell, height: down * cell }), pen = sheet.getContext("2d")!;
    pen.imageSmoothingQuality = "high";
    const gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    gl.setSize(big, big, false);
    const camera = new OrthographicCamera(-view / 2, view / 2, view - foot, -foot, 0.1, 30), clips = await Promise.all(STANDS.map((s) => move(s.clip)));
    camera.position.z = 10;
    for (const [i, { tokenId }] of firstThirty.entries()) {
      const body = await finiBody(tokenId), scene = new Scene(), sun = new DirectionalLight("#fff6e8", 1.95), rim = new DirectionalLight("#ffe9c9", 1.1), mixer = new AnimationMixer(body);
      sun.position.set(-3, 6.5, 6);
      rim.position.set(4.5, 3.2, -3.5);
      scene.add(body, sun, rim, new HemisphereLight("#eef6ff", "#d8e8c0", 1.3), new AmbientLight("#ffffff", 0.1));
      mixer.clipAction(clips[1]).play();
      mixer.update(0.01);
      body.scale.setScalar(fit(measure(body)));
      for (const [k, s] of STANDS.entries()) {
        mixer.stopAllAction();
        mixer.clipAction(clips[k]).play();
        mixer.setTime(s.at);
        wear(body, s.face);
        await new Promise((r) => setTimeout(r, 120)); // the face is a picture of its own
        gl.render(scene, camera);
        pen.drawImage(gl.domElement, (i % across) * cell, (Math.floor(i / across) + k * POSES_DOWN) * cell, cell, cell);
      }
    }
    return sheet.toDataURL("image/webp", 0.86);
  })();
}
