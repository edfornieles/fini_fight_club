import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera, Vector3, type Light } from "three";
import type { Shooters } from "./FiniShots";

const LAYER = 7;
const SIZE = 160;
const cache = new Map<number, string>();

/**
 * Takes one photo of each Fini's face from the model already on stage, so the
 * health display needs no extra art. Snaps into the arena canvas just before
 * the real frame is drawn over it, one Fini per frame, then never again.
 */
export function FiniFaces({ shooters, onFace }: { shooters: Shooters; onFace: (tokenId: number, url: string) => void }) {
  const sent = useRef(new Set<number>());
  const seen = useRef(new Map<number, number>());
  const kit = useMemo(() => {
    const cam = new PerspectiveCamera(24, 1, 0.1, 20);
    cam.layers.set(LAYER);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    return { cam, canvas, at: new Vector3(), fwd: new Vector3() };
  }, []);

  useFrame(({ gl, scene, clock }) => {
    for (const { group, rig, tokenId } of shooters.values()) {
      if (sent.current.has(tokenId)) continue;
      const known = cache.get(tokenId);
      if (known) { sent.current.add(tokenId); onFace(tokenId, known); continue; }
      const head = rig.current?.getObjectByName("Fin_Bone_Head");
      if (!rig.current || !head) continue;
      // Let the idle settle before the photo.
      const since = seen.current.get(tokenId) ?? clock.elapsedTime;
      seen.current.set(tokenId, since);
      if (clock.elapsedTime - since < 0.5) continue;

      const { cam, canvas, at, fwd } = kit;
      const shown = group.visible, { background, fog } = scene;
      const ratio = gl.getPixelRatio(), side = Math.min(SIZE / ratio, gl.domElement.width / ratio, gl.domElement.height / ratio);
      const autoShadow = gl.shadowMap.autoUpdate, alpha = gl.getClearAlpha();
      group.visible = true;
      group.updateWorldMatrix(true, true);
      head.getWorldPosition(at); at.y += 0.4 * group.scale.y;
      fwd.set(0.22, 0.04, 1).transformDirection(rig.current.matrixWorld);
      cam.position.copy(at).addScaledVector(fwd, 3.1);
      cam.lookAt(at);
      scene.traverse((o) => { if ((o as Light).isLight) o.layers.enable(LAYER); });
      rig.current.traverse((o) => o.layers.enable(LAYER));
      scene.background = null; scene.fog = null;
      gl.shadowMap.autoUpdate = false;
      gl.setClearAlpha(0);
      gl.setViewport(0, 0, side, side); gl.setScissor(0, 0, side, side); gl.setScissorTest(true);
      gl.render(scene, cam);
      const px = side * ratio, ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.drawImage(gl.domElement, 0, gl.domElement.height - px, px, px, 0, 0, SIZE, SIZE);
      gl.setScissorTest(false);
      gl.setViewport(0, 0, gl.domElement.width / ratio, gl.domElement.height / ratio);
      gl.setClearAlpha(alpha);
      gl.shadowMap.autoUpdate = autoShadow;
      scene.background = background; scene.fog = fog;
      rig.current.traverse((o) => o.layers.disable(LAYER));
      group.visible = shown;

      const url = canvas.toDataURL();
      cache.set(tokenId, url);
      sent.current.add(tokenId);
      onFace(tokenId, url);
      return;
    }
  });
  return null;
}
