/** Paints away from the page, so nobody playing ever feels a place being made. */
import { type Order, paintSheet, sheetsOf } from "./sheets";

const page = self as unknown as { onmessage: (e: MessageEvent<{ id: number; order: Order; i: number }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void };
page.onmessage = ({ data: { id, order, i } }) => {
  try {
    const bitmap = (paintSheet(order, sheetsOf(order)[i]) as OffscreenCanvas).transferToImageBitmap();
    page.postMessage({ id, bitmap }, [bitmap]);
  } catch { page.postMessage({ id }); }
};
