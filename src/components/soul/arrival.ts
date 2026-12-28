/** What a Finiboo brings home from being linked: something to say, and a picture of the moment. Kept for the walk to its page and no longer. */
import type { MoodReading } from "../../lib/moodSources";
import { feltOf, homecoming } from "../../world/soul";

export type Arrival = { tokenId: number; words: string; /** Goes on the picture. */ card: string; colour: string; picture: HTMLCanvasElement | null; at: number };
let coming: Arrival | null = null;

export function arrive(tokenId: number, sourceId: string, r: MoodReading, colour: string) {
  coming = { tokenId, words: homecoming(sourceId, r), card: feltOf(sourceId, r).card, colour, picture: null, at: Date.now() };
}
/** Copied at once: a 3D picture is wiped as soon as the next one is drawn. */
export function keepPicture(from: HTMLCanvasElement) {
  if (!coming) return;
  const c = document.createElement("canvas"), k = Math.min(1, 1400 / Math.max(from.width, from.height));
  c.width = Math.round(from.width * k);
  c.height = Math.round(from.height * k);
  c.getContext("2d")?.drawImage(from, 0, 0, c.width, c.height);
  coming.picture = c;
}
export const arrivalOf = (tokenId: number) => (coming?.tokenId === tokenId && Date.now() - coming.at < 9e4 ? coming : null);
export const settled = () => { coming = null; };
