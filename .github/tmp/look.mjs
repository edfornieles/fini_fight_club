// Temporary: photographs of Finiboos in their towns on the website.
import { chromium } from "playwright"; import fs from "node:fs";
const out = "look/out", WAIT = +(process.env.WAIT ?? 15000), STAND = process.env.STAND, only = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const TOWN = { London: "51.5085,-0.1257", "New York": "40.7143,-74.006", Shanghai: "31.2222,121.4581", Berlin: "52.5244,13.4105", Leeds: "53.7965,-1.5478" }, CODE = { clear: 0, cloud: 3, rain: 63, snow: 73, fog: 45 };
// name: path, town, weather, time of day, phone?, someone else's?
const SHOTS = {
  "doodle-london": ["/fini/1081", "London", "cloud", "day"], "doodle-london-clear": ["/fini/1081", "London", "clear", "day"], "doodle-london-rain": ["/fini/1081", "London", "rain", "day", 1], "doodle-london-night": ["/", "London", "clear", "night", 1],
  "doodle-london-phone": ["/fini/1081", "London", "cloud", "day", 1], "front-london": ["/", "London", "clear", "day"], "front-london-phone": ["/", "London", "clear", "golden", 1],
  "front-new-york": ["/", "New York", "clear", "golden", 1], "shanghai": ["/fini/1081", "Shanghai", "clear", "night"], "berlin-snow": ["/fini/1081", "Berlin", "snow", "day"],
  "front-leeds": ["/", "Leeds", "clear", "day"], "not-mine": ["/fini/1081", "London", "clear", "day", 0, 1],
};
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [name, [path, town, sky, hour, phone, other]] of Object.entries(SHOTS)) {
  if (only.length && !only.includes(name)) continue;
  const c = await b.newContext(phone ? { viewport: { width: 390, height: 788 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 744 }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 200)));
  await p.clock.setFixedTime(new Date("2026-12-28T13:30:00Z")).catch(() => {});
  if (STAND) await p.route(/characters\/\d+\.glb/, (r) => r.fulfill({ path: STAND }));
  await p.route(/api\.open-meteo\.com/, (r) => r.fulfill({ json: { current: { temperature_2m: 9, weather_code: CODE[sky], is_day: hour === "night" ? 0 : 1, wind_speed_10m: 5, wind_gusts_10m: 9 }, daily: { time: Array(7).fill("2026-12-28"), weather_code: Array(7).fill(CODE[sky]), temperature_2m_max: Array(7).fill(9) } } }));
  await p.addInitScript(([town, at, other]) => {
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
    put("fini.account.active", "guest"); put("cute_tos_accepted_v1", "1"); put("fini.voice.muted", "1");
    put("fini.account.guest.v1", { hand: [1145, 1207, 1095, 1068, 1052, 1563, 1081, 10, 1024, 121], starters: other ? [1145, 1207, 1095] : [1081, 1207, 1095], bench: [1068], stars: 115 });
    put("fini.account.guest.bestBud", "1081"); put("fini.woke.1081", new Date().toDateString());
    put("fini-mood-links-v1", { state: { linksByToken: { 1081: { sourceId: "weather", config: { city: town, at } } } }, version: 0 });
  }, [town, TOWN[town], other]);
  // Drawn without a graphics card, each frame takes so long that a photograph never gets its turn: so everything stands still for it.
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { if (!window.__still) f(t); }); });
  try {
    await p.goto(`http://localhost:5198${path}?sky=${hour}`); await p.waitForSelector("canvas", { timeout: 60000 }); await p.waitForTimeout(WAIT);
    await p.evaluate(() => { window.__still = true; }); await p.waitForTimeout(+(process.env.REST ?? 3000));
    await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90, timeout: 300000 }); console.log(name, "ok", await p.evaluate(() => document.querySelector(".town-credit")?.textContent ?? "no credit"));
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 200)); }
  await c.close();
}
await b.close();
