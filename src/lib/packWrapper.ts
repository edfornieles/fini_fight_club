/** The front of a Finiboo pack: pearl foil and the logo, nothing else. The website and the app both paint it from here. */
export const PACK_W = 760, PACK_H = 1080;
/** Where the tear runs, from the top. */
const TEAR = 146;

export function paintPack(g: CanvasRenderingContext2D, logo: HTMLImageElement | null) {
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
  if (logo) sticker(g, logo, 70, 620);
  // Crimped ends, and the crease it tears along.
  for (const y of [0, PACK_H - 58]) for (let x = 0; x < PACK_W; x += 14) { g.fillStyle = x % 28 ? "rgba(255,255,255,.5)" : "rgba(60,40,110,.2)"; g.fillRect(x, y, 14, 58); }
  g.fillStyle = "rgba(60,40,110,.22)";
  g.fillRect(0, TEAR, PACK_W, 3);
  g.fillStyle = "rgba(255,255,255,.7)";
  g.fillRect(0, TEAR + 3, PACK_W, 3);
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
