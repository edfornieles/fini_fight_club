/** A picture of how your cup of the day went, to send to friends. It gives nothing away about how to win it. */
import { type DailyGo, stood } from "../game/dojo/daily";
import { cupFor } from "../game/dojo/ladder";

const W = 1080, H = 1080;
const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * 0.55 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  c.closePath();
  c.lineJoin = "round"; c.lineWidth = r * 0.35;
  c.fillStyle = c.strokeStyle = on ? "#ffd95f" : "rgba(22,18,29,.28)";
  c.fill(); c.stroke();
}

export async function dailyPicture(go: DailyGo, picture: (id: number) => string): Promise<Blob> {
  const cup = cupFor(go.run.tier), won = go.run.phase === "won";
  // Whoever stood in, the three everyone was given are on it.
  const three = go.three;
  const [faces] = await Promise.all([Promise.all(three.map((id) => load(picture(id)))), document.fonts.load("700 90px 'Familjen Grotesk'")]);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = won ? "#5b3fe0" : "#37315f";
  c.fillRect(0, 0, W, H);
  // Rays from behind the three.
  c.save(); c.translate(W / 2, 640); c.fillStyle = "rgba(255,255,255,.08)";
  for (let i = 0; i < 14; i++) { c.rotate((Math.PI * 2) / 14); c.beginPath(); c.moveTo(0, 0); c.lineTo(-130, -1200); c.lineTo(130, -1200); c.fill(); }
  c.restore();
  c.fillStyle = "#fff"; c.textAlign = "center";
  c.font = "700 104px 'Familjen Grotesk', sans-serif"; c.fillText("Cup of the day", W / 2, 150);
  c.font = "600 42px 'Familjen Grotesk', sans-serif";
  const date = new Date(`${go.day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  c.fillText(`${date}. ${won ? `${cup.name} trophy won` : "The boss won this one"}`, W / 2, 216);
  [0, 2, 1].forEach((i) => {
    const face = faces[i], h = i === 1 ? 560 : 480, w = (h * face.width) / face.height;
    c.drawImage(face, W / 2 + (i - 1) * 310 - w / 2, 800 - h, w, h);
  });
  go.left.forEach((left, i) => {
    const x = W / 2 + (i - (go.left.length - 1) / 2) * 320;
    for (let k = 0; k < 3; k++) star(c, x + (k - 1) * 84, 886, 32, left > k);
  });
  c.fillStyle = "#fff"; c.font = "700 48px 'Familjen Grotesk', sans-serif";
  c.fillText(`${stood(go)} of 9 still standing`, W / 2, 990);
  c.font = "600 34px 'Familjen Grotesk', sans-serif"; c.globalAlpha = 0.8; c.fillText("fini.boo", W / 2, 1042);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
}
