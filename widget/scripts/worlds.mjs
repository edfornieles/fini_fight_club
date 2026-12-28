/** Photographs the app's own scenes with nobody in them, for the widget: every place, weather and kind of money day, at three times of day.
 *  Also the flowers it plants for a week of prices, and the rain, snow and lights that move in front of it all.
 *  Run `npm run widget:dev` first, then `node widget/scripts/worlds.mjs [only names with this in]`. The painted cities are apart: `worlds.mjs cities [only names with this in]`. Needed again after changing how a scene looks. */
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const out = fileURLToPath(new URL(process.argv[2] === "cities" ? "../samples/" : "../web/public/worlds/", import.meta.url)), air = fileURLToPath(new URL("../android/app/src/main/res/drawable-nodpi/", import.meta.url));
const at = process.env.FINI_DEV ?? "http://localhost:5199/", only = process.argv[2] ?? "";
for (const d of [out, air]) mkdirSync(d, { recursive: true });
const PLACES = { meadow: "daylight", pitch: "football", garden: "company", den: "steam", party: "countdown" };
const SKIES = ["clear", "cloud", "fog", "rain", "storm", "tornado", "snow", "wind", "hot", "frost"], MONEY = ["bigup", "up", "level", "down", "bigdown", "rebound", "swing", "shut"];
const GAMES = { matchday: "Match day", playing: "Playing now", bigwin: "Big win", win: "Win", draw: "Draw", loss: "Loss", bigloss: "Big loss", match: "Between games", rest: "Summer break" }; // the names are pretend.ts's
const scenes = [...Object.entries(PLACES).map(([p, source]) => [p, `source=${source}&sky=`]), ...SKIES.map((s) => [`meadow-${s}`, `source=weather&sky=${s}`]), ...MONEY.map((m) => [`garden-${m}`, `source=company&sky=&pose=${m}&series=1,2,3,4,5,6,7,8`]), ...Object.entries(GAMES).map(([k, name]) => [`pitch-${k}`, `source=football&sky=&game=${name}`]), ...["gridiron", "basketball", "baseball", "hockey"].flatMap((sport) => ["match", "win", "loss"].map((k) => [`${sport}-${k}`, `source=football&sky=&sport=${sport}&game=${GAMES[k]}`]))];
// `cities` photographs the painted ones, which are samples: they go in widget/samples, for the simulated phone only.
const cities = only === "cities", lands = ["london", "new-york", "shanghai", "berlin", "los-angeles", "paris"].flatMap((l) => SKIES.map((s) => [`${l}-${s}`, `source=weather&where=${l}&sky=${s}`]));
const jobs = (cities ? lands : scenes).flatMap(([name, ask]) => ["day", "dusk", "night"].map((phase) => ({ name: `${name}-${phase}`, size: [1200, 800], ask: `film=1&fini=0&${ask}&phase=${phase}` })));
if (!cities) for (const mood of ["up", "shut", "down", "bigdown"]) for (let step = 0; step < 5; step++) jobs.push({ name: `flower-${mood}-${step}`, size: [300, 540], ask: `flower=${step}&mood=${mood}` }); // open, shut, bowed and hanging, at five heights
const todo = jobs.filter((j) => j.name.includes(cities ? process.argv[3] ?? "" : only)); // `cities berlin` does just that one

/** The last touch on every photograph, the way a film is graded: soft far away, deeper colour, light that spills, warm sun and cool shade. */
const finish = async (url) => {
  const i = new Image();
  i.src = url;
  await i.decode();
  const w = i.width, h = i.height, sheet = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c.getContext("2d"); };
  const far = sheet(), all = sheet(), rich = sheet(), spill = sheet();
  far.filter = "blur(3.2px)";
  far.drawImage(i, 0, 0);
  far.filter = "none";
  far.globalCompositeOperation = "destination-in";
  let l = far.createLinearGradient(0, h * 0.4, 0, h * 0.62);
  l.addColorStop(0, "#000000"); l.addColorStop(1, "#00000000");
  far.fillStyle = l;
  far.fillRect(0, 0, w, h);
  all.drawImage(i, 0, 0);
  all.drawImage(far.canvas, 0, 0);
  rich.filter = "contrast(1.2) saturate(1.12) brightness(.9)";
  rich.drawImage(all.canvas, 0, 0);
  spill.filter = "brightness(.8) contrast(2.3) blur(20px)";
  spill.drawImage(rich.canvas, 0, 0);
  rich.filter = "none";
  rich.globalCompositeOperation = "screen";
  rich.globalAlpha = 0.24;
  rich.drawImage(spill.canvas, 0, 0);
  rich.globalAlpha = 1;
  rich.globalCompositeOperation = "soft-light";
  l = rich.createLinearGradient(0, 0, w * 0.9, h);
  l.addColorStop(0, "#ffd89a5c"); l.addColorStop(0.55, "#fff0c81c"); l.addColorStop(1, "#24508a70");
  rich.fillStyle = l;
  rich.fillRect(0, 0, w, h);
  return rich.canvas.toDataURL("image/webp", 0.82);
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const save = (file, url) => { writeFileSync(file, Buffer.from(url.split(",")[1], "base64")); console.log(file.split("/").pop(), Math.round(statSync(file).size / 1024) + " KB"); };
await Promise.all([0, 1, 2].map(async () => {
  for (let job; (job = todo.shift());) {
    const page = await browser.newPage({ viewport: { width: job.size[0], height: job.size[1] } });
    await page.goto(at + "?" + job.ask);
    if (job.ask.startsWith("film")) {
      await page.waitForFunction(() => window.__to);
      if (cities) await page.waitForFunction(() => performance.getEntriesByName("place").length); // not before the painting is there
      await page.waitForTimeout(2000);
      const plain = await page.evaluate(() => { for (let t = 0; t < 9; t += 1 / 15) window.__to(t, false); window.__to(9, true); return window.__shot("image/png"); });
      save(`${out}${job.name}.webp`, await page.evaluate(finish, plain));
    } else {
      await page.waitForSelector("canvas");
      await page.waitForTimeout(6000);
      save(`${out}${job.name}.webp`, await page.evaluate(() => { const c = document.createElement("canvas"), g = c.getContext("2d"), from = document.querySelector("canvas"); c.width = from.width; c.height = from.height; g.filter = "contrast(1.1) saturate(1.1)"; g.drawImage(from, 0, 0); return c.toDataURL("image/webp", 0.86); }));
    }
    await page.close();
  }
}));

// What moves in the air, on nothing: each is six pictures that run round without a jump.
if ("air".includes(only)) {
  const page = await browser.newPage();
  for (const kind of ["rain", "snow", "glow"]) for (let i = 0; i < 6; i++) save(`${air}air_${kind}_${i}.webp`, await page.evaluate(([kind, i]) => {
    const c = document.createElement("canvas"), g = c.getContext("2d"), w = (c.width = 300), h = (c.height = 360);
    let s = kind === "rain" ? 7 + i * 101 : 7;
    for (let k = 0; k < 5; k++) s = (s * 16807) % 2147483647;
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, soft = (x, y, r, col, a) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${col},${a})`); l.addColorStop(0.35, `rgba(${col},${a * 0.75})`); l.addColorStop(1, `rgba(${col},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    if (kind === "rain") for (let n = 0; n < 34; n++) { // no drop is seen twice
      const near = rnd(), l = 16 + near * 26, x = rnd() * w * 1.1, y = rnd() * (h + l) - l, f = g.createLinearGradient(x, y, x - l * 0.13, y + l);
      f.addColorStop(0, "rgba(235,246,255,0)"); f.addColorStop(1, `rgba(235,246,255,${0.3 + near * 0.35})`);
      g.strokeStyle = f; g.lineWidth = 0.7 + near * 0.9; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.13, y + l); g.stroke();
    } else for (let n = 0; n < (kind === "snow" ? 40 : 16); n++) { // each comes and goes in its own time, moving a little
      const near = rnd(), x = rnd() * w, y = rnd() * h, u = (i / 6 + rnd()) % 1, a = Math.sin(u * Math.PI);
      if (kind === "snow") soft(x + Math.sin(u * 4 + n) * 4, y + u * (22 + near * 26), 1.6 + near * 2.8, "255,255,255", a * 0.95);
      else { const px = x + Math.sin(u * 5 + n) * 5, py = h * 0.35 + y * 0.6 - u * 14; soft(px, py, 7 + near * 6, "255,226,140", a * 0.32); soft(px, py, 1.5 + near * 1.2, "255,250,225", a); }
    }
    return c.toDataURL("image/webp", 0.8);
  }, [kind, i]));
}
await browser.close();
