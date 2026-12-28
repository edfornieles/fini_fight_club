/** The front of a FiniCard painted on a canvas, for the cards that fly out of a pack. Laid out like the small card. */
import type { Fini } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { PACK_H, PACK_W, paintPack } from "../../lib/packWrapper";
import { rarityForFini } from "../../lib/packRarity";
import { displayFiniName } from "../../state/finiNamesStore";
import { ELEMENTS, elementsOf, statsOf } from "../../world/cards";
import { getCosmosBackdrop } from "../three/RunPortraits";
import { SHAPES, SIGNS } from "./signs";

/** How tall a card is for its width. The page has it as --fb-card. */
export const CARD = 7 / 4;

type G = CanvasRenderingContext2D;
const INK = "#15121f", FONT = '"Familjen Grotesk", system-ui, sans-serif';

/** `part` of a colour, the rest white. */
function pale(hex: string, part: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(255 + (((n >> s) & 255) - 255) * part)).join()})`;
}
function sweep(g: G, w: number, h: number, stops: [number, string][]) {
  const s = g.createLinearGradient(0, 0, w, h);
  stops.forEach(([at, c]) => s.addColorStop(at, c));
  return s;
}

/** The pack's foil, from the middle where it has no crimps. */
export function paintFoil(g: G, w: number, h: number) {
  const foil = document.createElement("canvas");
  foil.width = PACK_W;
  foil.height = PACK_H;
  paintPack(foil.getContext("2d")!, null);
  const across = Math.min(PACK_W, (800 * w) / h);
  g.drawImage(foil, (PACK_W - across) / 2, 190, across, 800, 0, 0, w, h);
}

const EDGE = 3.4, WHOLE_EDGE = 2.6, PAD = 3, HEAD = 18, FOOT = 32;
const isWhole = (fini: Fini) => ["ultra", "mythic"].includes(rarityForFini(fini).id);

/** Where the Finiboo stands on a card, clear of the frame and the words: the middle of its feet, and the most room it may take. */
export function standsAt(w: number, h: number, fini: Fini) {
  const u = w / 100, whole = isWhole(fini), edge = (whole ? WHOLE_EDGE : EDGE) * u, tall = h - edge * 2;
  const top = HEAD * u, high = tall - top - FOOT * u, low = top + high * (whole ? 1 : 0.97);
  // `frame`: what may be seen of it. Its picture, or on a card that is all picture, everything between the name and the words.
  const side = edge + (whole ? 0.6 : PAD + 0.6) * u;
  return { x: w / 2, y: edge + low, wide: (w - edge * 2) * 0.92, high: low - top - (whole ? 0 : high * 0.02), frame: { x: side, y: edge + top + (whole ? 0 : 0.6 * u), w: w - side * 2, h: high - (whole ? 0 : 1.2 * u) } };
}

/** `who`: its picture. Left out where it moves about on the card by itself. */
export function paintCard(g: G, w: number, h: number, fini: Fini, who?: HTMLImageElement | null) {
  const u = w / 100, rarity = rarityForFini(fini).id, own = elementsOf(fini), color = ELEMENTS[own[0]].color, whole = isWhole(fini);
  const edge = (whole ? WHOLE_EDGE : EDGE) * u, in_ = w - edge * 2, tall = h - edge * 2;

  // Its edge says how rare it is, as on the page.
  if (rarity === "rare" || rarity === "ultra") paintFoil(g, w, h);
  else {
    g.fillStyle = rarity === "mythic" ? sweep(g, w, h, [[0, "#b87a12"], [0.24, "#ffe08a"], [0.38, "#fff6cf"], [0.55, "#d89a25"], [0.74, "#ffe9a6"], [1, "#b87a12"]])
      : rarity === "uncommon" ? sweep(g, w, h, [[0, "#b9bccb"], [0.28, "#f7f8fc"], [0.46, "#a9adc0"], [0.66, "#eef0f7"], [1, "#b3b7c8"]]) : pale(color, 0.88);
    g.fillRect(0, 0, w, h);
  }

  g.save();
  g.translate(edge, edge);
  g.beginPath();
  g.roundRect(0, 0, in_, tall, 3 * u);
  g.fillStyle = sweep(g, in_, tall, [[0, pale(color, 0.66)], [0.55, pale(color, 0.44)], [1, pale(color, 0.7)]]);
  g.fill();
  g.save();
  g.clip();

  const pad = PAD * u, head = HEAD * u, foot = FOOT * u;
  const art = whole ? { x: 0, y: 0, w: in_, h: tall } : { x: pad, y: head, w: in_ - pad * 2, h: tall - head - foot };
  const scene = getCosmosBackdrop("rare", fini.clan, fini.family)?.image as HTMLCanvasElement | undefined;
  g.save();
  g.beginPath();
  g.roundRect(art.x, art.y, art.w, art.h, whole ? 0 : 2 * u);
  g.fillStyle = clanColor(fini.clan);
  g.fill();
  if (!whole) { g.lineWidth = 1.2 * u; g.strokeStyle = "#fff"; g.stroke(); }
  g.clip();
  const size = Math.max(art.w, art.h);
  if (scene) g.drawImage(scene, art.x + (art.w - size) / 2, art.y + (art.h - size) / 2, size, size);
  g.restore();
  if (whole) {
    const veil = g.createLinearGradient(0, 0, 0, tall), mist = pale(color, 0.5);
    veil.addColorStop(0, "rgba(255,255,255,.65)");
    veil.addColorStop(0.22, "rgba(255,255,255,0)");
    veil.addColorStop(0.7, mist.replace("rgb(", "rgba(").replace(")", ",0)"));
    veil.addColorStop(0.84, mist);
    g.fillStyle = veil;
    g.fillRect(0, 0, in_, tall);
  }
  if (who) {
    const at = standsAt(w, h, fini), k = Math.min(at.wide / who.width, at.high / who.height);
    g.save();
    g.shadowColor = "rgba(30,10,60,.4)";
    g.shadowBlur = 3 * u;
    g.shadowOffsetY = u;
    g.drawImage(who, at.x - edge - (who.width * k) / 2, at.y - edge - who.height * k, who.width * k, who.height * k);
    g.restore();
  }

  // Its name along the top. Health and elements under the picture.
  const mid = tall - 20.5 * u, r = 6.5 * u;
  let x = in_ - pad;
  for (const e of [...own].reverse()) {
    g.fillStyle = ELEMENTS[e].color;
    g.beginPath();
    g.arc(x - r, mid, r, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x - r * 2, mid - r);
    g.scale(r / 12, r / 12);
    g.fillStyle = "#fff";
    g.fill(new Path2D(SHAPES[e]), "evenodd");
    g.restore();
    x -= r * 2 + 1.6 * u;
  }
  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  g.font = `700 ${16 * u}px ${FONT}`;
  g.fillText(String(statsOf(fini, rarity).health), pad, mid + 5.6 * u);
  g.font = `700 ${13 * u}px ${FONT}`;
  g.fillText(displayFiniName(fini), pad, 13.4 * u, in_ - pad * 2);

  // Its clan and how rare it is along the bottom.
  const low = tall - 6.4 * u;
  g.font = `600 ${8 * u}px ${FONT}`;
  g.fillText(fini.clan, pad, low + 2.6 * u, in_ * 0.62);
  const [sign, at] = SIGNS[rarity], k = (7.4 * u) / 11, half = (at.length * 11) / 2;
  g.translate(in_ - pad - half * k, low);
  g.scale(k, k);
  g.fillStyle = rarity === "mythic" ? "#8a5200" : INK;
  for (const dx of at) { g.save(); g.translate(dx, 0); g.fill(new Path2D(sign)); g.restore(); }
  g.restore();
  g.lineWidth = 0.7 * u;
  g.strokeStyle = "rgba(255,255,255,.85)";
  g.beginPath();
  g.roundRect(0, 0, in_, tall, 3 * u);
  g.stroke();
  g.restore();
}
