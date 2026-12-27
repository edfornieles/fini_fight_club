// Temporary: photographs the new Finiboo page. STANDIN=file.glb where the real models can't be reached.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const day = (h) => `2026-12-28T${h}:00Z`;
const week = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10));
const links = { 1207: ["weather", { city: "London" }], 1145: ["weather", { city: "Lapland" }], 1081: ["sports", { team: "Manchester United" }] };
const VIEW = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };
const SHOTS = [
  // name, screen, who, hour, weather code, what to do
  ["phone-rain", "phone", 1207, "12:30", 63], ["phone-snow", "phone", 1145, "12:30", 73], ["phone-football", "phone", 1081, "12:30", 0], ["phone-plain", "phone", 1052, "12:30", 0],
  ["phone-feed", "phone", 1207, "12:30", 0, "Feed"], ["phone-play", "phone", 1207, "12:30", 0, "Play ball"], ["phone-night", "phone", 1207, "02:00", 0], ["phone-about", "phone", 1207, "12:30", 63, "about"],
  ["phone-stranger", "phone", 1020, "12:30", 0],
  ["desk-rain", "desk", 1207, "12:30", 63], ["desk-plain", "desk", 1052, "12:30", 0], ["desk-football", "desk", 1081, "12:30", 0], ["desk-feed", "desk", 1207, "12:30", 0, "Feed"], ["desk-about", "desk", 1207, "12:30", 63, "about"],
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
  const game = { idEvent: "1", strHomeTeam: "Manchester United", strAwayTeam: "Leeds United", intHomeScore: "2", intAwayScore: "1", dateEvent: "2026-12-26", strSport: "Soccer" };
  await p.route(/\/api\/sports|thesportsdb/, (r) => { const u = r.request().url(); return r.fulfill({ json: /searchteams/.test(u) ? { teams: [{ idTeam: "9", strTeam: "Manchester United", strSport: "Soccer" }] } : /eventslast/.test(u) ? { results: [game] } : /thesportsdb/.test(u) ? { events: [] } : { team: { idTeam: "9", strTeam: "Manchester United", strSport: "Soccer" }, results: [game], next: null } }); });
  await p.clock.install({ time: new Date(day(hour)) });
  const began = Date.now(); await p.goto(`http://localhost:5199/fini/${id}`);
  await p.waitForFunction(() => document.querySelector(".them__place")?.style.getPropertyValue("--head"), null, { timeout: 90000 }).catch(() => console.log(name, "nobody came"));
  await p.waitForTimeout(+(process.env.WAIT ?? 9000));
  if (act === "about") { await p.locator(".them__about").screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88, timeout: 90000 }); }
  else {
    if (act) { await p.getByRole("button", { name: act }).click({ timeout: 60000 }); await p.waitForTimeout(5000); }
    await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88, timeout: 90000 });
  }
  console.log(Math.round((Date.now() - began) / 1000), name, await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector(".them__place")?.style.cssText].join(" "))); await c.close();
};
const todo = [...SHOTS]; await Promise.all(Array.from({ length: +(process.env.AT_ONCE ?? 2) }, async () => { while (todo.length) { const s = todo.shift(); await shoot(s).catch((e) => console.log(s[0], "FAILED", e.message.slice(0, 300))); } }));
await b.close();
