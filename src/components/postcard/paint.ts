/** Everything on a postcard but the living picture: a painted sheet with a window in it. The page lays it over the scene, and the
 *  picture you send is the same sheet over a still of the same scene, so the two can never differ. */
import { roster } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { asset } from "../../lib/assetUrl";
import { characterOf } from "../../world/characters";
import { type Card, dateOf, titleOf, underOf } from "../../world/postcards";
import { wordsFor } from "../../world/postcardWords";

/** As tall as a real one, held upright. */
export const CARD = { w: 1080, h: 1512 }, WINDOW = { x: 40, y: 40, w: 1000, h: 1020 };
const INK = "#16121d", PEN = "#27346b", FONT = "'Familjen Grotesk', sans-serif", HAND = "Caveat, 'Segoe Print', cursive";

const byId = new Map(roster.map((f) => [f.tokenId, f]));
export const nameOn = (c: Card) => c.name ?? byId.get(c.fini)?.name ?? "A Finiboo";
export function lineOn(c: Card) { const f = byId.get(c.fini); return wordsFor(characterOf(c.fini, f?.family, f?.clan).voice, c.moment); }
export const colourOf = (c: Card) => clanColor(byId.get(c.fini)?.clan);

const picture = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

function wrap(x: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && x.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return line ? [...lines, line] : lines;
}
/** The biggest size at which it fits. */
function fit(x: CanvasRenderingContext2D, text: string, width: number, from: number, font: (s: number) => string) {
  let s = from;
  do x.font = font(s); while (x.measureText(text).width > width && (s -= 4) > 24);
  return s;
}

/** Its own face on a stamp, stuck on by paw. */
function stamp(x: CanvasRenderingContext2D, face: HTMLImageElement | null, colour: string) {
  const w = 236, h = 290, r = 7.5, m = 18, s = document.createElement("canvas");
  s.width = w; s.height = h;
  const p = s.getContext("2d")!;
  p.fillStyle = "#fff"; p.fillRect(0, 0, w, h);
  // The holes bite into the edge, corner to corner.
  p.globalCompositeOperation = "destination-out";
  const across = 11, down = 13;
  for (let i = 0; i <= across; i++) for (const y of [0, h]) { p.beginPath(); p.arc((i * w) / across, y, r, 0, 7); p.fill(); }
  for (let i = 0; i <= down; i++) for (const e of [0, w]) { p.beginPath(); p.arc(e, (i * h) / down, r, 0, 7); p.fill(); }
  p.globalCompositeOperation = "source-over";
  p.beginPath(); p.rect(m, m, w - m * 2, h - m * 2); p.clip();
  p.fillStyle = colour; p.fillRect(0, 0, w, h);
  if (face) { // from the top of its head down to about its tummy
    const k = Math.min((w - m * 2 - 16) / face.width, ((h - m * 2) * 1.25) / face.height), tall = face.height * k;
    // Darker behind, or a pale one on its own pale colour can't be seen.
    p.fillStyle = "rgba(22,18,29,.2)"; p.fillRect(0, 0, w, h);
    p.drawImage(face, (w - face.width * k) / 2, Math.max(m + 18, (h - tall) / 2), face.width * k, tall);
  }
  x.save();
  x.translate(CARD.w - 40 - w / 2, 1094 + h / 2); x.rotate(0.035);
  x.shadowColor = "rgba(22,18,29,.38)"; x.shadowBlur = 10; x.shadowOffsetY = 3;
  x.drawImage(s, -w / 2, -h / 2);
  x.restore();
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** Real ink, a bit missing where the paper dipped. */
function postmark(x: CanvasRenderingContext2D, c: Card) {
  const d = dateOf(c), s = document.createElement("canvas"), W = 460, H = 220;
  s.width = W; s.height = H;
  const p = s.getContext("2d")!;
  p.strokeStyle = p.fillStyle = INK; p.lineWidth = 5; p.textAlign = "center"; p.textBaseline = "middle";
  const cx = 112, cy = 110;
  p.beginPath(); p.arc(cx, cy, 92, 0, 7); p.stroke();
  p.lineWidth = 3; p.beginPath(); p.arc(cx, cy, 60, 0, 7); p.stroke();
  p.font = `700 23px ${FONT}`;
  const round = "FINIBOO POST";
  for (let i = 0; i < round.length; i++) { p.save(); p.translate(cx, cy); p.rotate((i - (round.length - 1) / 2) * 0.262); p.fillText(round[i], 0, -76); p.restore(); }
  for (const a of [-0.42, 0, 0.42]) { p.save(); p.translate(cx, cy); p.rotate(a); p.beginPath(); p.arc(0, 76, 4, 0, 7); p.fill(); p.restore(); }
  const [big, small] = c.moment === "invite" ? ["JUST", "FOR YOU"] : [`${d.getDate()} ${MONTHS[d.getMonth()]}`, String(d.getFullYear())];
  p.font = `700 34px ${FONT}`; p.fillText(big, cx, cy - 13);
  p.font = `700 ${small.length > 4 ? 23 : 26}px ${FONT}`; p.fillText(small, cx, cy + 20);
  p.lineWidth = 5;
  for (let i = 0; i < 5; i++) { p.beginPath(); for (let q = 0; q <= 236; q += 4) p[q ? "lineTo" : "moveTo"](cx + 100 + q, 46 + i * 32 + Math.sin(q / 17) * 7); p.stroke(); }
  p.globalCompositeOperation = "destination-out";
  let seed = c.fini * 7 + d.getDate();
  const next = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { p.globalAlpha = 0.25 + next() * 0.6; p.beginPath(); p.arc(next() * W, next() * H, 0.8 + next() * 2.6, 0, 7); p.fill(); }
  x.save(); x.globalAlpha = 0.66; x.translate(676, 1080); x.rotate(-0.09); x.drawImage(s, 0, 0); x.restore();
}

/** Two boxes, and only one answer. Drawn by paw, so not quite square. */
function boxes(x: CanvasRenderingContext2D, ticked: boolean) {
  x.save();
  x.translate(66, 1310); x.rotate(-0.012);
  x.strokeStyle = x.fillStyle = PEN; x.lineWidth = 5; x.lineJoin = x.lineCap = "round"; x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.font = `600 62px ${HAND}`;
  let at = 0;
  for (const [i, says] of ["yes", "also yes"].entries()) {
    x.beginPath(); x.moveTo(at + 1, 3); x.lineTo(at + 43, i ? -1 : 1); x.lineTo(at + 45, 42); x.lineTo(at - 1, i ? 45 : 43); x.closePath(); x.stroke();
    if (ticked && !i) { x.lineWidth = 9; x.beginPath(); x.moveTo(at + 8, 18); x.quadraticCurveTo(at + 18, 26, at + 21, 36); x.quadraticCurveTo(at + 34, 2, at + 62, -20); x.stroke(); x.lineWidth = 5; }
    x.fillText(says, at + 62, 41);
    at += 62 + x.measureText(says).width + 54;
  }
  x.restore();
}

export async function paintSheet(c: Card): Promise<HTMLCanvasElement> {
  const [face, logo] = await Promise.all([picture(`/cards/${c.fini}.webp`), picture(asset("/finiboo-logo.svg")), document.fonts?.load(`700 60px ${FONT}`).catch(() => null), document.fonts?.load("600 60px Caveat").catch(() => null)]);
  const sheet = document.createElement("canvas"), { w, h } = CARD, v = WINDOW;
  sheet.width = w; sheet.height = h;
  const x = sheet.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
  x.clearRect(v.x, v.y, v.w, v.h);

  // The headline, straight on the picture.
  const title = titleOf(c), under = underOf(c);
  x.save();
  x.beginPath(); x.rect(v.x, v.y, v.w, v.h); x.clip();
  const shade = x.createLinearGradient(0, v.y, 0, v.y + 400);
  // The moon and the lights are the picture: smaller words, and nothing dimmed.
  const above = c.moment === "moon" || c.moment === "lights";
  shade.addColorStop(0, above ? "rgba(22,18,45,0)" : "rgba(22,18,45,.5)"); shade.addColorStop(1, "rgba(22,18,45,0)");
  x.fillStyle = shade; x.fillRect(v.x, v.y, v.w, 400);
  // A match has its scoreboard at the top right, with the teams on it, so the headline keeps to the left and leaves them to it.
  const ground = c.moment === "win" || c.moment === "loss", room = ground ? 400 : v.w - 90, mid = ground ? v.x + 44 + room / 2 : c.moment === "moon" ? v.x + 275 : w / 2; // the moon is up on the right
  x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; x.textAlign = "center";
  (x as { letterSpacing?: string }).letterSpacing = "-7px";
  const size = fit(x, title, room, above ? 120 : 208, (s) => `700 ${s}px ${FONT}`), base = v.y + 34 + size * 0.8;
  x.fillText(title, mid - 3, base);
  (x as { letterSpacing?: string }).letterSpacing = "-1px";
  if (under && !ground) { fit(x, under, v.w - 120, 54, (s) => `600 ${s}px ${FONT}`); x.fillText(under, w / 2, base + 70); }
  x.restore();
  (x as { letterSpacing?: string }).letterSpacing = "0px";

  stamp(x, face, colourOf(c));
  postmark(x, c);

  // What it wrote, in its own paw.
  x.fillStyle = PEN; x.textAlign = "left"; x.textBaseline = "alphabetic";
  const line = lineOn(c), wide = 618;
  const invite = c.moment === "invite", tall = invite ? 165 : 250;
  let hand = 76, lines: string[];
  do { x.font = `600 ${hand}px ${HAND}`; lines = wrap(x, line, wide); } while (lines.length * hand * 0.92 > tall && (hand -= 2) > 40);
  x.save(); x.translate(62, 1158); x.rotate(-0.012);
  lines.forEach((l, i) => x.fillText(l, 0, i * hand * 0.92));
  x.restore();
  if (invite) boxes(x, !!c.yes);
  x.font = `700 86px ${HAND}`;
  fit(x, nameOn(c), 480, 86, (s) => `700 ${s}px ${HAND}`);
  x.fillText(nameOn(c), 62, h - 56);
  if (logo) { const lh = 46, lw = (logo.width / logo.height) * lh; x.drawImage(logo, w - 40 - lw, h - 40 - lh, lw, lh); }
  if (c.match) { x.fillStyle = "#625c6d"; x.font = `500 22px ${FONT}`; x.textAlign = "right"; x.fillText(c.match.sport === "soccer" || c.match.sport === "basketball" ? "Data by SportScore" : "Results from TheSportsDB", w - 270, h - 50); }
  return sheet;
}

/** The sheet over a still of the scene. JPEG: WhatsApp makes one of it anyway, and it is a tenth of the size. */
export async function paintPicture(c: Card, scene: HTMLCanvasElement): Promise<Blob | null> {
  const out = document.createElement("canvas"), v = WINDOW;
  out.width = CARD.w; out.height = CARD.h;
  const x = out.getContext("2d")!, k = Math.max(v.w / scene.width, v.h / scene.height), sw = v.w / k, sh = v.h / k;
  x.fillStyle = "#fff"; x.fillRect(0, 0, CARD.w, CARD.h);
  x.imageSmoothingQuality = "high";
  x.drawImage(scene, (scene.width - sw) / 2, (scene.height - sh) / 2, sw, sh, v.x, v.y, v.w, v.h);
  x.drawImage(await paintSheet(c), 0, 0);
  return new Promise((ok) => out.toBlob(ok, "image/jpeg", 0.9));
}
