// Temporary: photographs the new Finiboo page. STANDIN=file.glb where the real models can't be reached.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "widget/shots", only = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const day = (h) => `2026-12-28T${h}:00Z`;
const week = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10));
const G = { // us, foe, home, score, sport, their id
  1081: ["Manchester United", "Wolverhampton Wanderers", 1, [2, 1], "Soccer"], 1207: ["Brighton and Hove Albion", "Nottingham Forest", 1, [0, 1], "Soccer"],
  1068: ["Tampa Bay Buccaneers", "Washington Commanders", 1, [27, 20], "American Football"], 1095: ["Los Angeles Lakers", "Oklahoma City Thunder", 0, [118, 112], "Basketball"],
  1046: ["New York Yankees", "Arizona Diamondbacks", 1, [5, 3], "Baseball"], 1145: ["Toronto Maple Leafs", "Columbus Blue Jackets", 1, [4, 2], "Ice Hockey"],
};
const links = Object.fromEntries(Object.entries(G).map(([id, g]) => [id, ["sports", { team: g[0] }]]));
const VIEW = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };
const SHOTS = [
  ["desk-united", "desk", 1081, "12:30", 0],
  ["desk-brighton", "desk", 1207, "12:30", 0],
  ["desk-gridiron", "desk", 1068, "12:30", 0],
  ["desk-basketball", "desk", 1095, "12:30", 0],
  ["desk-baseball", "desk", 1046, "12:30", 0],
  ["desk-hockey", "desk", 1145, "12:30", 0],
  ["phone-united", "phone", 1081, "12:30", 0],
  ["phone-brighton", "phone", 1207, "12:30", 0],
  ["phone-gridiron", "phone", 1068, "12:30", 0],
  ["phone-basketball", "phone", 1095, "12:30", 0],
  ["phone-baseball", "phone", 1046, "12:30", 0],
  ["phone-hockey", "phone", 1145, "12:30", 0],
].filter((s) => !only.length || only.includes(s[0]));
const shoot = async ([name, screen, id, hour, code, act]) => {
  const c = await b.newContext({ ...VIEW[screen], timezoneId: "UTC", locale: "en-GB" }), p = await c.newPage();
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 300)));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) console.log(name, "LOG", m.text().slice(0, 300)); });
  await p.addInitScript(([links]) => {
    if (localStorage.getItem("fini.account.active")) return;
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.bestBud", "1207");
    put("fini.account.guest.v1", { hand: [1207, 1563, 1081, 1145, 121, 1052, 10, 1095, 1030, 1029], starters: [1207, 1145, 1081], bench: [1563, 121, 1052, 10], stars: 300 });
    put("fini.account.guest.friendship", { care: { 1207: 9 } });
    put("fini.account.guest.energy", { energy: {}, pantry: { berry: 3, acorn: 2, honey: 1, chili: 1 }, gear: {}, equipped: {}, budGiftDay: "2026-12-28" }); put("fini.woke.1207", new Date().toDateString());
    put("fini-mood-links-v1", { state: { linksByToken: Object.fromEntries(Object.entries(links).map(([k, [sourceId, config]]) => [k, { sourceId, config }])) }, version: 0 });
  }, [links]);
  if (process.env.STANDIN) await p.route(/\/characters\/\d+\.glb/, (r) => r.fulfill({ path: process.env.STANDIN, contentType: "model/gltf-binary" }));
  await p.route(/geocoding-api/, (r) => { const q = new URL(r.request().url()).searchParams.get("name"); return r.fulfill({ json: { results: [q === "London" ? { name: q, latitude: 51.5, longitude: -0.13 } : { name: q, latitude: 67.9, longitude: 23.7 }] } }); });
  await p.route(/\/\/api\.open-meteo\.com/, (r) => r.fulfill({ json: { current: { temperature_2m: code === 73 ? -4 : 9, weather_code: code, is_day: hour > "08" ? 1 : 0, wind_speed_10m: 8, wind_gusts_10m: 14 }, daily: { time: week, weather_code: [3, 61, 63, 2, 0, 45, code], temperature_2m_max: [8, 9, 10, 7, 6, 8, 9] } } }));
  const [us, foe, home, n, strSport] = G[id], ev = { idEvent: "1", idHomeTeam: home ? "9" : "8", idAwayTeam: home ? "8" : "9", strTimestamp: "2026-12-27T15:00:00", strStatus: "FT", strHomeTeam: home ? us : foe, strAwayTeam: home ? foe : us, intHomeScore: String(n[home ? 0 : 1]), intAwayScore: String(n[home ? 1 : 0]), dateEvent: "2026-12-27", strSport };
  const row = { idTeam: "9", strTeam: us, strColour1: "#DA291C", strColour2: "#FBE122", strSport };
  await p.route(/\/api\/sports|thesportsdb/, (r) => { const u = r.request().url(); return r.fulfill({ json: /searchteams/.test(u) ? { teams: [row] } : /eventslast/.test(u) ? { results: [ev] } : /thesportsdb/.test(u) ? { events: [] } : { team: row, results: [ev], next: null } }); });
  await p.clock.install({ time: new Date(day(hour)) });
  const began = Date.now(); await p.goto(`http://localhost:5188/fini/${id}`);
  // Drawn in software, some of them take a second a frame, so the page's clock is stepped by hand.
  await p.clock.pauseAt(new Date(+new Date(day(hour)) + 30000)).catch(() => {});
  const step = async (n, ms = 60) => { for (let i = 0; i < n; i++) { await p.clock.runFor(ms / 2); await p.waitForTimeout(20); } };
  const here = () => p.evaluate(() => !!document.querySelector(".them__place")?.style.getPropertyValue("--head"));
  for (let i = 0; i < 150 && !(await here()); i++) { await p.clock.runFor(17); await p.waitForTimeout(400); }
  if (!(await here())) console.log(name, "nobody came");
  await step(+(process.env.FRAMES ?? 60));
  if (act && act !== "about") { await p.getByRole("button", { name: act }).dispatchEvent("click"); await step(40); }
  if (act === "about") await p.evaluate(() => document.getElementById("about").scrollIntoView());
  await (act === "about" ? p.locator(".them__about") : p).screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
  console.log(Math.round((Date.now() - began) / 1000), name, await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector(".them__place")?.style.cssText].join(" "))); await c.close();
};
const todo = [...SHOTS]; await Promise.all(Array.from({ length: +(process.env.AT_ONCE ?? 2) }, async () => { while (todo.length) { const s = todo.shift(); await shoot(s).catch((e) => console.log(s[0], "FAILED", e.message.slice(0, 300))); } }));
await b.close();
