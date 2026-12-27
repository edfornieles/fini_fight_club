/** The picture a player can send to a friend: their Fini as it looks right now, its name and
 *  what it just said. Drawn in the browser; nothing is uploaded. */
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

export async function drawShareCard(o: { stage: HTMLCanvasElement | null; name: string; line: string; /** The colour they were painted on. */ colour: string }): Promise<Blob | null> {
  await document.fonts?.load("700 60px 'Familjen Grotesk'").catch(() => {});
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  if (!x) return null;
  x.fillStyle = o.colour; x.fillRect(0, 0, W, H);

  // Speech bubble, as tall as its words.
  x.font = "600 56px 'Familjen Grotesk', sans-serif";
  x.textAlign = "center"; x.textBaseline = "middle";
  const lines = wrap(x, o.line, W - 260);
  const bw = Math.min(W - 120, Math.max(...lines.map((l) => x.measureText(l).width)) + 120), bh = lines.length * 72 + 76;
  const bx = (W - bw) / 2, by = 72;
  x.fillStyle = "#fff";
  x.beginPath(); x.roundRect(bx, by, bw, bh, 40); x.fill();
  x.beginPath(); x.moveTo(W / 2 - 28, by + bh - 2); x.lineTo(W / 2 + 28, by + bh - 2); x.lineTo(W / 2, by + bh + 36); x.fill();
  x.fillStyle = "#16121d";
  lines.forEach((l, i) => x.fillText(l, W / 2, by + 38 + 36 + i * 72));

  // The live 3D view, kept in proportion and standing just above the name.
  if (o.stage?.width && o.stage.height) {
    const room = { top: by + bh + 20, bottom: H - 210 }, h = room.bottom - room.top;
    const side = Math.min(o.stage.width, o.stage.height * (W / h)), sx = (o.stage.width - side) / 2;
    const k = Math.min(W / side, h / o.stage.height);
    x.drawImage(o.stage, sx, 0, side, o.stage.height, (W - side * k) / 2, room.bottom - o.stage.height * k, side * k, o.stage.height * k);
  }
  x.fillStyle = "#16121d";
  let size = 116;
  do x.font = `700 ${size}px 'Familjen Grotesk', sans-serif`; while (x.measureText(o.name).width > W - 120 && (size -= 4) > 40);
  x.fillText(o.name, W / 2, H - 140);
  x.font = "600 38px 'Familjen Grotesk', sans-serif";
  x.fillText("fini.boo", W / 2, H - 62);
  return new Promise((done) => { try { c.toBlob(done, "image/png"); } catch { done(null); } });
}
