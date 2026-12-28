/** The front of a Finiboo pack: pearl foil and the logo, nothing else. The website and the app both paint it from here. */
export const PACK_W = 760, PACK_H = 1080;
/** Where the tear runs, from the top. */
const TEAR = 146;

/** Candy foil in cut facets: each one catches the light a little differently. */
function paintFacets(g: CanvasRenderingContext2D, w: number, h: number, size: number) {
  const bg = g.createLinearGradient(0, 0, w, h);
  ([["#ff9fd8", 0], ["#c4adff", 0.28], ["#8fe3f7", 0.55], ["#ffe588", 0.8], ["#ff9d85", 1]] as const).forEach(([c, p]) => bg.addColorStop(p, c));
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  for (let y = 0; y * size < h; y++) for (let x = 0; (x - 0.25) * size < w; x++) {
    const n = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1, l = (x - 0.25) * size, r = l + size, t = y * size;
    g.fillStyle = n > 0.5 ? `rgba(255,255,255,${(n - 0.5) * 0.7})` : `rgba(120,90,190,${n * 0.16})`;
    g.beginPath();
    g.moveTo(l, t);
    g.lineTo(r, t + (n > 0.5 ? size : 0));
    g.lineTo(n > 0.3 ? l : r, t + size);
    g.fill();
  }
}

export function paintPack(g: CanvasRenderingContext2D, logo: HTMLImageElement | null) {
  paintFacets(g, PACK_W, PACK_H, 80);
  if (logo) sticker(g, logo, 70, 620, (TEAR + PACK_H - 58) / 2, 20);
  // Crimped ends, and the crease it tears along.
  for (const y of [0, PACK_H - 58]) for (let x = 0; x < PACK_W; x += 14) { g.fillStyle = x % 28 ? "rgba(255,255,255,.5)" : "rgba(60,40,110,.2)"; g.fillRect(x, y, 14, 58); }
  g.fillStyle = "rgba(60,40,110,.22)";
  g.fillRect(0, TEAR, PACK_W, 3);
  g.fillStyle = "rgba(255,255,255,.7)";
  g.fillRect(0, TEAR + 3, PACK_W, 3);
}

/** The back of every card: the pack's foil and its logo, inside a white line. */
export function paintCardBack(g: CanvasRenderingContext2D, w: number, h: number, logo: HTMLImageElement | null) {
  const u = w / 100;
  paintFacets(g, w, h, w / 7);
  g.lineWidth = u * 0.9;
  g.strokeStyle = "#fff";
  g.beginPath();
  g.roundRect(u * 4.4, u * 4.4, w - u * 8.8, h - u * 8.8, u * 3.6);
  g.stroke();
  if (logo) sticker(g, logo, u * 14, u * 72, h / 2, u * 2.4);
}

/** The logo with a white edge that follows its letters, so its colours hold their own against the foil. */
function sticker(g: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, w: number, middle: number, edge: number) {
  const h = (w * logo.height) / logo.width, y = middle - h / 2;
  const white = document.createElement("canvas");
  white.width = g.canvas.width;
  white.height = g.canvas.height;
  const p = white.getContext("2d")!;
  for (let i = 0; i < 48; i++) for (const r of [edge, edge / 2]) p.drawImage(logo, x + Math.cos((i * Math.PI) / 24) * r, y + Math.sin((i * Math.PI) / 24) * r, w, h);
  p.globalCompositeOperation = "source-in";
  p.fillStyle = "#fff";
  p.fillRect(0, 0, white.width, white.height);
  g.save();
  g.shadowColor = "rgba(70,40,120,.32)";
  g.shadowBlur = edge * 1.1;
  g.shadowOffsetY = edge / 2;
  g.drawImage(white, 0, 0);
  g.restore();
  g.drawImage(logo, x, y, w, h);
}
