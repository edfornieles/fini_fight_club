/** The picture a player can send to a friend: their Fini as it looks right now, its name and
 *  what it just said. Drawn in the browser; nothing is uploaded. */
import type { FiniLiveMood } from "./finiMood";

const SKY: Record<FiniLiveMood, [string, string]> = {
  happy: ["#9ed9f7", "#ffe3ec"],
  neutral: ["#cfe3f2", "#f3ecf7"],
  sad: ["#8fa9c9", "#d9dfec"],
  sick: ["#7d8aa8", "#c9cde0"],
  angry: ["#f0a58f", "#ffe0d2"],
};

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
    else line = next;
  }
  return line ? [...lines, line] : lines;
}

export async function drawShareCard(o: { stage: HTMLCanvasElement | null; name: string; line: string; mood: FiniLiveMood }): Promise<Blob | null> {
  await Promise.all([document.fonts?.load("600 60px Fredoka"), document.fonts?.load("700 34px Nunito")]).catch(() => {});
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  if (!x) return null;
  const [top, low] = SKY[o.mood];
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top); sky.addColorStop(1, low);
  x.fillStyle = sky; x.fillRect(0, 0, W, H);

  // Speech bubble, as tall as its words.
  x.font = "600 58px Fredoka, sans-serif";
  x.textAlign = "center"; x.textBaseline = "middle";
  const lines = wrap(x, o.line, W - 260);
  const bw = Math.min(W - 120, Math.max(...lines.map((l) => x.measureText(l).width)) + 120), bh = lines.length * 72 + 76;
  const bx = (W - bw) / 2, by = 72;
  x.fillStyle = "#fff";
  x.beginPath(); x.roundRect(bx, by, bw, bh, 56); x.fill();
  x.beginPath(); x.moveTo(W / 2 - 28, by + bh - 2); x.lineTo(W / 2 + 28, by + bh - 2); x.lineTo(W / 2, by + bh + 36); x.fill();
  x.fillStyle = "#1e1620";
  lines.forEach((l, i) => x.fillText(l, W / 2, by + 38 + 36 + i * 72));

  // The live 3D view, kept in proportion and standing just above the name.
  if (o.stage?.width && o.stage.height) {
    const room = { top: by + bh + 20, bottom: H - 210 }, h = room.bottom - room.top;
    const side = Math.min(o.stage.width, o.stage.height * (W / h)), sx = (o.stage.width - side) / 2;
    const k = Math.min(W / side, h / o.stage.height);
    x.drawImage(o.stage, sx, 0, side, o.stage.height, (W - side * k) / 2, room.bottom - o.stage.height * k, side * k, o.stage.height * k);
  }
  x.fillStyle = "#1e1620";
  let size = 92;
  do x.font = `600 ${size}px Fredoka, sans-serif`; while (x.measureText(o.name).width > W - 120 && (size -= 4) > 40);
  x.fillText(o.name, W / 2, H - 140);
  x.font = "700 36px Nunito, sans-serif";
  x.fillText("fini.boo", W / 2, H - 62);
  return new Promise((done) => { try { c.toBlob(done, "image/png"); } catch { done(null); } });
}
