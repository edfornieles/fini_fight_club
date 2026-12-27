/** Draws every item model once, on a clear background. Run by shoot.mjs inside the dev server. */
import { DirectionalLight, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ITEM_MODELS, itemModel } from "../../src/components/three/itemModels";

const TURN: Record<string, number> = { chili: 0.15, chamomile: -0.1, tea_time: -0.1, cheer: 0 };

export function draw(): Record<string, string> {
  const r = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(512, 512);
  r.setClearColor(0, 0);
  r.toneMapping = NeutralToneMapping;
  r.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new DirectionalLight("#fff4e0", 2.4), rim = new DirectionalLight("#cfe4ff", 1.4);
  key.position.set(-2, 3, 3);
  rim.position.set(3, 1, -2);
  scene.add(key, rim);
  const camera = new PerspectiveCamera(24, 1, 0.1, 20);
  camera.position.set(0, 0.55, 3.1);
  camera.lookAt(0, 0.02, 0);
  const small = document.createElement("canvas");
  small.width = small.height = 192;
  const pen = small.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  return Object.fromEntries(
    ITEM_MODELS.map((id) => {
      const model = itemModel(id);
      model.rotation.y = TURN[id] ?? -0.25;
      scene.add(model);
      r.render(scene, camera);
      scene.remove(model);
      pen.clearRect(0, 0, 192, 192);
      pen.drawImage(r.domElement, 0, 0, 192, 192);
      return [id, small.toDataURL("image/webp", 0.9)];
    }),
  );
}
