/** Takes still pictures with the game's own renderer. A second one would load every Fini onto the graphics chip twice,
 *  and on some phones the two upset each other. */
import { type Camera, Color, type Scene, Vector4, type WebGLRenderer } from "three";

let main: WebGLRenderer | null = null;
const waiting: (() => void)[] = [];
export function openStudio(r: WebGLRenderer) {
  main = r;
  waiting.splice(0).forEach((f) => f());
}
export const studio = () => (main ? Promise.resolve() : new Promise<void>((r) => waiting.push(r)));

/** The largest picture there is room for. */
export const room = () => { const c = main!.domElement; return Math.min(c.width, c.height); };

/** The game draws itself again before the screen is next shown, so nobody sees this happen. */
export function snap(scene: Scene, camera: Camera, size: number): HTMLCanvasElement {
  const r = main!, view = r.getViewport(new Vector4()), colour = r.getClearColor(new Color()), alpha = r.getClearAlpha(), side = size / r.getPixelRatio();
  r.setViewport(0, 0, side, side);
  r.setClearColor(0, 0);
  r.render(scene, camera);
  const out = document.createElement("canvas");
  out.width = out.height = size;
  out.getContext("2d")!.drawImage(r.domElement, 0, r.domElement.height - size, size, size, 0, 0, size, size);
  r.setViewport(view);
  r.setClearColor(colour, alpha);
  return out;
}
