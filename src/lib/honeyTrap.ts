/** Honey Trap and the two who star in it: January's double special. The banner, the Collection and the game's page all go by this file. */
import type { Visitor } from "../state/visitors";
import { countHoney } from "./honeyCount";
import { countOnce } from "./visits";

export const ALIBOO = 11820, JENBOO = 11821, PAIR = [ALIBOO, JENBOO] as const, PAIR_NAMES = "Aliboo and Jenboo";
/** The game's address, for people. The link that gets sent is made from it, so this is the one place to change it. */
export const HONEY_PATH = "/honeytrap";
/** The game itself, brought in by scripts/honeytrap/bring.mjs. Browsers keep its films and pictures for a year, so a changed game needs a new folder. */
export const HONEY_GAME = "/play/honeytrap-8/index.html";
/** The two as soft toys: a bigger look, and somewhere to leave an email. Brought in the same way, with "toys" after the folder. */
export const TOYS_PATH = "/honeytrap/toys", HONEY_TOYS = "/play/honeytrap-toys-1/index.html";
export const honeyLink = () => location.origin + HONEY_PATH;

/** Both of them, when both are in packs now. */
export function pairHere(out: readonly Visitor[]): [Visitor, Visitor] | null {
  const [a, b] = PAIR.map((t) => out.find((v) => v.token === t && v.here));
  return a && b ? [a, b] : null;
}

/** A friend's score to beat, from a link such as /honeytrap?beat=486. Anything else is ignored. */
export function toBeat(search: string): number | null {
  const n = new URLSearchParams(search).get("beat") ?? "";
  return /^[1-9]\d{0,5}$/.test(n) ? Number(n) : null;
}

const PICTURE = "/specials/honeytrap/share.jpg", WORDS = "Honey Trap Special. Read all about it!";
let file: File | null = null;
/** Fetched ahead of the press: a phone only opens its share sheet straight after a tap. */
export async function readyPicture() {
  if (file) return;
  try { file = new File([await (await fetch(PICTURE)).blob()], "honey-trap.jpg", { type: "image/jpeg" }); } catch { /* the link goes alone */ }
}
/** Sends the picture and the link. Gives back what to say about it, or "" when the phone's own sheet did the talking. */
export async function sendHoney(): Promise<string> {
  const url = honeyLink();
  try {
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${WORDS} ${url}` });
    else if (navigator.share) await navigator.share({ text: WORDS, url });
    else await navigator.clipboard.writeText(url);
    void countOnce("link");
    countHoney("share");
    return "share" in navigator ? "" : "Link copied";
  } catch (e) {
    return (e as Error)?.name === "AbortError" ? "" : url; // closed the sheet, or copying isn't allowed: then show the link
  }
}
