// Temporary: goes through the real race the way a player would, and photographs it.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2), WAIT = +(process.env.WAIT ?? 9000), S = process.env.QUICK ? 1 : 2; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const VIEW = { phone: { viewport: { width: 390, height: 700 }, deviceScaleFactor: S, isMobile: true, hasTouch: true }, side: { viewport: { width: 750, height: 342 }, deviceScaleFactor: S, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 } };
const seed = (o) => { if (localStorage.getItem("fini.account.active")) return; const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.v1", { hand: [1145, 1207, 1095, 1068, 1052, 1563, 1081, 10, 1024, 121], starters: [1145, 1207, 1095], bench: [1068, 1052, 1563, 1081, 10], stars: 183 }); if (o.cove) put("fini.rally.coveOpen", "1"); if (o.learned) put("fini.rally.learned", "steer drift item"); if (o.gear) put("fini.account.guest.home", { waiting: [], joined: false, home: { begun: true, treats: { berry: 3 }, wearing: { 1145: o.gear, 1095: "acornhelm" } } }); };
const click = (p, name) => p.getByRole("button", { name }).first().dispatchEvent("click");
const RUN = {
  menu: async (p, snap) => snap(),
  garage: async (p, snap) => { await click(p, "Your kart"); await p.waitForTimeout(800); await snap(); },
  items: async (p, snap) => { await click(p, "Your kart"); await p.locator("dialog[open]").getByRole("button", { name: "What the items do" }).click(); await p.waitForTimeout(800); await snap(); },
  race: async (p, snap, wait) => {
    await click(p, /^Race$/); await p.waitForTimeout(400); await snap("1-count");
    await p.waitForFunction(() => rally.elapsed > 1.6, null, { timeout: 90000 }); await snap("2-steer");
    await p.evaluate(() => { localStorage.setItem("x", "1"); });
    await click(p, "Pause"); await p.waitForTimeout(WAIT / 2); await snap("3-paused"); await click(p, "Keep going");
    await p.evaluate(() => { const c = rally.cars[0]; c.held = "Peach"; c.uses = 1; }); await p.waitForTimeout(3500); await snap("4-item");
    await p.evaluate(() => { rally.cars.forEach((c, i) => (c.distance = 1645 * 0 + rally.cars[0].distance)); const L = window.rallyLength ?? 0; });
  },
  gear: async (p, snap) => { await snap("menu"); await click(p, /^Race$/); await p.waitForFunction(() => rally.elapsed > 1.2, null, { timeout: 90000 }); await snap("racing"); },
  results: async (p, snap) => {
    await click(p, /^Race$/); await p.waitForFunction(() => rally.elapsed > 0.3, null, { timeout: 90000 });
    await p.evaluate((place) => { const N = 3 * 663; }, 1);
    const n = await p.evaluate(async () => (await import("/src/game/rally/race.ts")).finish);
    await p.evaluate((n) => { rally.cars.forEach((c, i) => { c.distance = n - [6, 9, 14, 20, 25][i]; if (i === 1) c.distance = n - 1; }); rally.lap = 3; }, n);
    await p.keyboard.down("ArrowUp");
    await p.getByRole("button", { name: "Race again" }).waitFor({ timeout: 90000 }); await p.waitForTimeout(WAIT / 2); await snap();
  },
};
const jobs = Object.keys(VIEW).flatMap((v) => Object.keys(RUN).map((k) => [`${v}-${k}`, v, k])).filter((j) => !only.length || only.includes(j[0]));
for (const [name, v, k] of jobs) {
  const c = await b.newContext(VIEW[v]), p = await c.newPage(); await p.addInitScript(seed, { cove: k !== "results", learned: k === "gear", gear: k === "gear" && (process.env.GEAR ?? "berrypack") });
  p.on("pageerror", (e) => !e.message.startsWith("Could not load") && console.log(name, "ERR", e.message.slice(0, 300)));
  try { await p.goto("http://localhost:5199/race"); await p.waitForSelector(".race-go", { timeout: 60000 }); await p.waitForTimeout(WAIT);
    await RUN[k](p, (x) => p.screenshot({ path: `${out}/${name}${x ? "-" + x : ""}.jpg`, type: "jpeg", quality: 90, timeout: 90000 })); console.log(name, "ok"); }
  catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); await p.screenshot({ path: `${out}/${name}-failed.jpg`, type: "jpeg" }).catch(() => {}); }
  await c.close();
}
await b.close();
