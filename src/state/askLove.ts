/** When a favourite asks what they love. Straight after it is named, and until that is answered or put off, even if they leave the
 *  page half way. After that it only brings it up again by itself on another day, three times at most. Kept on this device. */
import { useAccount } from "./accountStore";

type Note = { /** Named, and not answered yet. */ now?: true; /** How often it has brought it up since. */ times: number; /** The last day it did. */ day: string };
const TIMES = 3;
const key = () => `fini.account.${useAccount.getState().id ?? "guest"}.love`;
const today = (at: number) => new Date(at).toDateString();

function read(): Note {
  try { const n = JSON.parse(localStorage.getItem(key()) ?? "null"); if (n && typeof n.times === "number") return n; } catch { /* blocked, or not ours */ }
  return { times: 0, day: "" };
}
const keep = (n: Note) => { try { localStorage.setItem(key(), JSON.stringify(n)); } catch { /* blocked: asked again next time */ } };

/** They have just been named. */
export const askSoon = () => keep({ now: true, times: 0, day: "" });
export const wants = (): "now" | null => (read().now ? "now" : null);
/** Not now. Not again today either. */
export const skip = (at = Date.now()) => keep({ times: read().times, day: today(at) });
export const later = (at = Date.now()) => { const n = read(); return !n.now && n.times < TIMES && n.day !== today(at); };
export const seen = (at = Date.now()) => { const n = read(); if (n.day !== today(at)) keep({ times: n.times + 1, day: today(at) }); };
