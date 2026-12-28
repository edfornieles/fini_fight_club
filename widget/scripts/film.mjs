/** Films the home scene one frame at a time, so it is smooth however slow this computer is. Run `npm run widget:dev` first, then:
 *    node widget/scripts/film.mjs stills out.jpg "fini=1077&sky=rain" 3 9.2 10     those seconds, side by side
 *    node widget/scripts/film.mjs film out.mp4 "fini=1077&sky=rain" 0 14           from, to
 *    node widget/scripts/film.mjs everyone out.jpg "sky=rain" 3                    all thirty Finis at that second
 *  SIZE=540x960 sets the picture size. Needs ffmpeg for films. */
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const [kind, out, query, ...times] = process.argv.slice(2), secs = times.map(Number);
const [width, height] = (process.env.SIZE ?? "405x720").split("x").map(Number), at = process.env.FINI_DEV ?? "http://localhost:5199/", FPS = 30;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

/** Opens a scene and stands it at its first frame. */
async function open(q) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => console.log("page:", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log("page:", m.text().slice(0, 600)); });
  await page.goto(`${at}?film=1&${q}`);
  await page.waitForFunction(() => window.__to, null, { timeout: 60000 });
  await page.waitForFunction(() => { window.__to(0, true); return window.__ready(); }, null, { timeout: 90000, polling: 200 });
  await page.waitForTimeout(1200); // faces and moves
  let now = 0;
  const to = (s, shoot = true) => page.evaluate(async ([from, end, fps, shoot]) => {
    for (let f = from + 1; f <= end; f++) { window.__to(f / fps, shoot && f === end); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } // moves start between frames
    return shoot ? window.__shot() : "";
  }, [now, (now = Math.max(now, Math.round(s * FPS))), FPS, shoot]);
  return { page, to };
}
const bytes = (url) => Buffer.from(url.split(",")[1], "base64");
async function sheet(shots, w, file) {
  const page = await browser.newPage({ viewport: { width: w * Math.min(6, shots.length), height: 100 } });
  await page.setContent(`<style>body{margin:0;display:flex;flex-wrap:wrap;font:600 13px sans-serif}div{width:${w}px;position:relative}img{width:100%;display:block}b{position:absolute;left:6px;top:4px;color:#fff;text-shadow:0 0 4px #000}</style>${shots.map(([n, u]) => `<div><b>${n}</b><img src="${u}"></div>`).join("")}`);
  writeFileSync(file, await page.screenshot({ fullPage: true, type: "jpeg", quality: 88 }));
}

if (kind === "stills") {
  const { to } = await open(query), shots = [];
  for (const s of secs) shots.push([s, await to(s)]);
  await sheet(shots, Math.min(width, Number(process.env.WIDE ?? 330)), out);
} else if (kind === "film") {
  const { page, to } = await open(query), ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "medium", "-movflags", "+faststart", out + ".silent.mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  if (secs[0]) await to(secs[0], false);
  for (let f = Math.round(secs[0] * FPS); f <= secs[1] * FPS; f++) if (!ff.stdin.write(bytes(await to(f / FPS)))) await new Promise((r) => ff.stdin.once("drain", r));
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  writeFileSync(out + ".wav", bytes(await page.evaluate((s) => window.__listen(s), secs[1] + 0.1)));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", out + ".silent.mp4", "-ss", String(secs[0]), "-i", out + ".wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out]);
  rmSync(out + ".silent.mp4");
  rmSync(out + ".wav");
} else {
  const roster = readFileSync(fileURLToPath(new URL("../../src/game/run/roster.ts", import.meta.url)), "utf8"), jobs = [...roster.matchAll(/^\s+\["([^"]+)", (\d+), \d, "/gm)].map((m, i) => ({ i, name: m[1], id: m[2] })), shots = [];
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      const { page, to } = await open(`${query}&fini=${j.id}`), row = [];
      for (const s of secs) row.push([`${j.name} ${j.id}`, await to(s)]);
      shots[j.i] = row;
      await page.close();
    }
  }));
  await sheet(shots.flat(), 230, out);
}
await browser.close();
