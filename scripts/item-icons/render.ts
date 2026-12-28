/** Draws every item model once, on a clear background. Run by shoot.mjs inside the dev server. The models bring their own light. */
import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { ITEM_MODELS, itemModel } from "../../src/components/three/itemModels";

const TURN: Record<string, number> = { chili: 0.1, chamomile: -0.1, tea_time: -0.1, cheer: 0, tag_back: 0, counter_pop: 0, starboots: -0.1, berrypack: -0.35 };

export function draw(): Record<string, string> {
  const r = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(768, 768);
  r.setClearColor(0, 0);
  const scene = new Scene(), camera = new PerspectiveCamera(23.5, 1, 0.1, 20);
  camera.position.set(0, 0.62, 3.1);
  camera.lookAt(0, -0.02, 0);
  const small = document.createElement("canvas");
  small.width = small.height = 256;
  const pen = small.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  return Object.fromEntries(
    ITEM_MODELS.map((id) => {
      const model = itemModel(id);
      model.rotation.y = TURN[id] ?? -0.25;
      scene.add(model);
      r.render(scene, camera);
      scene.remove(model);
      pen.clearRect(0, 0, 256, 256);
      pen.drawImage(r.domElement, 0, 0, 256, 256);
      return [id, small.toDataURL("image/webp", 0.9)];
    }),
  );
}
