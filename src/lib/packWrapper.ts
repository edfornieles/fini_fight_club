/** The front of a Finiboo pack: pearl foil and the logo, nothing else. One that is still being saved for has a bar of Stars on it too. The website and the app both paint it from here. */
export const PACK_W = 760, PACK_H = 1080;
/** Where the tear runs, from the top. */
const TEAR = 146;

/** Stars so far, and what a pack costs. */
export type Saving = { have: number; need: number };

export function paintPack(g: CanvasRenderingContext2D, logo: HTMLImageElement | null, saving?: Saving) {
  const bg = g.createLinearGradient(0, 0, PACK_W, PACK_H);
  ([["#ff9fd8", 0], ["#c4adff", 0.28], ["#8fe3f7", 0.55], ["#ffe588", 0.8], ["#ff9d85", 1]] as const).forEach(([c, p]) => bg.addColorStop(p, c));
  g.fillStyle = bg;
  g.fillRect(0, 0, PACK_W, PACK_H);
  // Cut-foil facets: each one catches the light a little differently.
  for (let y = 0; y < 14; y++) for (let x = 0; x < 10; x++) {
    const n = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;
    g.fillStyle = n > 0.5 ? `rgba(255,255,255,${(n - 0.5) * 0.7})` : `rgba(120,90,190,${n * 0.16})`;
    g.beginPath();
    g.moveTo(x * 80 - 20, y * 80);
    g.lineTo(x * 80 + 60, y * 80 + (n > 0.5 ? 80 : 0));
    g.lineTo(x * 80 + (n > 0.3 ? -20 : 60), y * 80 + 80);
    g.fill();
  }
  if (saving) unlit(g, saving);
  if (logo) sticker(g, logo, 70, 620);
  // Crimped ends, and the crease it tears along.
  for (const y of [0, PACK_H - 58]) for (let x = 0; x < PACK_W; x += 14) { g.fillStyle = x % 28 ? "rgba(255,255,255,.5)" : "rgba(60,40,110,.2)"; g.fillRect(x, y, 14, 58); }
  g.fillStyle = "rgba(60,40,110,.22)";
  g.fillRect(0, TEAR, PACK_W, 3);
  g.fillStyle = "rgba(255,255,255,.7)";
  g.fillRect(0, TEAR + 3, PACK_W, 3);
  if (saving) starBar(g, saving);
}

const filled = ({ have, need }: Saving) => Math.max(0, Math.min(1, have / need));

/** The foil has no colour yet above the line that the Stars have reached. */
function unlit(g: CanvasRenderingContext2D, saving: Saving) {
  const line = PACK_H - PACK_H * filled(saving), slope = 46;
  g.save();
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(PACK_W, 0);
  g.lineTo(PACK_W, line - slope);
  g.lineTo(0, line + slope);
  g.clip();
  g.globalCompositeOperation = "saturation";
  g.fillStyle = "#808080";
  g.fillRect(0, 0, PACK_W, PACK_H);
  g.globalCompositeOperation = "multiply";
  g.fillStyle = "#a99fd0";
  g.fillRect(0, 0, PACK_W, PACK_H);
  g.restore();
  g.strokeStyle = "rgba(255,255,255,.95)";
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(0, line + slope);
  g.lineTo(PACK_W, line - slope);
  g.stroke();
}

function starBar(g: CanvasRenderingContext2D, saving: Saving) {
  const x = 60, y = 818, w = PACK_W - 120, h = 104, part = filled(saving), pill = (px: number, py: number, pw: number, ph: number) => { g.beginPath(); g.roundRect(px, py, pw, ph, ph / 2); };
  g.save();
  g.shadowColor = "rgba(40,20,90,.45)";
  g.shadowBlur = 20;
  g.shadowOffsetY = 8;
  g.fillStyle = "#fff";
  pill(x, y, w, h);
  g.fill();
  g.restore();
  g.fillStyle = "#1b1438";
  pill(x + 9, y + 9, w - 18, h - 18);
  g.fill();
  g.save();
  g.clip();
  const lit = g.createLinearGradient(0, y, 0, y + h);
  lit.addColorStop(0, "#fff0ad");
  lit.addColorStop(0.45, "#ffd95f");
  lit.addColorStop(1, "#f5a623");
  g.fillStyle = lit;
  const end = x + 9 + Math.max(h * 0.95, (w - 18) * part);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(end + 14, y);
  g.lineTo(end - 14, y + h);
  g.lineTo(x, y + h);
  g.fill();
  g.restore();
  // The star in the logo's shape, then the numbers. They turn dark where the bar has reached them.
  g.fillStyle = "#1b1438";
  g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 14 : 30, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(x + h / 2 + 4 + Math.cos(a) * r, y + h / 2 + 2 + Math.sin(a) * r); }
  g.fill();
  const words = `${saving.have} / ${saving.need}`, cx = PACK_W / 2 + 24, cy = y + h / 2 + 4;
  g.font = '700 58px "Familjen Grotesk", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fff";
  g.fillText(words, cx, cy);
  g.save();
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(end + 14, y);
  g.lineTo(end - 14, y + h);
  g.lineTo(x, y + h);
  g.clip();
  g.fillStyle = "#1b1438";
  g.fillText(words, cx, cy);
  g.restore();
}

/** The logo with a white edge that follows its letters, so its colours hold their own against the foil. */
function sticker(g: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, w: number) {
  const h = (w * logo.height) / logo.width, y = (TEAR + PACK_H - 58 - h) / 2, edge = 20;
  const white = document.createElement("canvas");
  white.width = PACK_W;
  white.height = PACK_H;
  const p = white.getContext("2d")!;
  for (let i = 0; i < 48; i++) for (const r of [edge, edge / 2]) p.drawImage(logo, x + Math.cos((i * Math.PI) / 24) * r, y + Math.sin((i * Math.PI) / 24) * r, w, h);
  p.globalCompositeOperation = "source-in";
  p.fillStyle = "#fff";
  p.fillRect(0, 0, PACK_W, PACK_H);
  g.save();
  g.shadowColor = "rgba(70,40,120,.32)";
  g.shadowBlur = 22;
  g.shadowOffsetY = 10;
  g.drawImage(white, 0, 0);
  g.restore();
  g.drawImage(logo, x, y, w, h);
}
