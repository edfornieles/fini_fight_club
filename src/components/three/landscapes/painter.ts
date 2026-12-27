/** Orders places from the painter's worker, and keeps the last few asked for. */
import PainterWorker from "./painter.worker?worker&inline"; // inside the page, so it also works where there are no other files to fetch
import { keyOf, type Order, paintSheet, type Sheet, sheetsOf } from "./sheets";

export type Painting = Sheet & { canvas: HTMLCanvasElement };
let worker: Worker | null | undefined, ids = 0;
const waiting = new Map<number, (b?: ImageBitmap) => void>();
const giveUp = () => { worker?.terminate(); worker = null; waiting.forEach((done) => done()); waiting.clear(); };
function painter() {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof ImageBitmapRenderingContext === "undefined") return worker;
  try {
    worker = new PainterWorker();
    worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data.bitmap); waiting.delete(data.id); };
    worker.onerror = giveUp; // an old browser, or one that refuses: paint on the page instead
  } catch { worker = null; }
  return worker;
}

async function one(order: Order, sheet: Sheet, i: number): Promise<Painting> {
  const w = painter(), bitmap = w && (await new Promise<ImageBitmap | undefined>((done) => { waiting.set(++ids, done); w.postMessage({ id: ids, order, i }); }));
  if (!bitmap) { await new Promise((r) => setTimeout(r, 20)); return { ...sheet, canvas: paintSheet(order, sheet) as HTMLCanvasElement }; }
  const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
  canvas.getContext("bitmaprenderer")!.transferFromImageBitmap(bitmap);
  return { ...sheet, canvas };
}

const kept = new Map<string, Promise<Painting[]>>();
/** Ask for a place. Asking again, or ahead of time, costs nothing. */
export function order(o: Order): Promise<Painting[]> {
  const key = keyOf(o);
  let made = kept.get(key);
  if (!made) {
    made = (async () => { const out: Painting[] = []; for (const [i, s] of sheetsOf(o).entries()) out.push(await one(o, s, i)); return out; })();
    made.catch(() => kept.delete(key));
  }
  kept.delete(key);
  kept.set(key, made);
  for (const old of [...kept.keys()].slice(0, -2)) kept.delete(old); // where you are, and where you go next
  return made;
}
