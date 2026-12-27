// Temporary: photographs the leaderboard. The scores are this week's real ones, without anyone's name.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2), WAIT = +(process.env.WAIT ?? 9000); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const S = process.env.QUICK ? 1 : 2;
const VIEW = { phone: { viewport: { width: 390, height: 788 }, deviceScaleFactor: S, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 860 }, deviceScaleFactor: S === 2 ? 1.5 : 1 } };
const RALLY = { wood: [[1081, 58.8927, 1], [121, 60.6628, 1], [1045, 67.9095, 1]], cove: [[1081, 61.2918, 2]], star: [[1081, 67.4141, 1]] };
const RUN = { battle: ["", 1], race: ["?track=wood", 1], star: ["?track=star", 1], cove: ["?track=cove", 1], list: ["", 1, 330], full: ["", 2], film: ["", 1] };
const SHOTS = Object.keys(RUN).flatMap((k) => ["phone", "desk"].map((v) => [`${v}-${k}`, v, k])).filter((s) => !only.length || only.includes(s[0]));
await Promise.all(SHOTS.map(async ([name, screen, k]) => {
  const c = await b.newContext(VIEW[screen]), p = await c.newPage(), [q, played, down] = RUN[k];
  p.on("pageerror", (e) => !e.message.startsWith("Could not load") && console.log(name, "ERR", e.message.slice(0, 300)));
  await p.route("**/rest/v1/rpc/rally_board", (r) => { const t = r.request().postDataJSON()?.course ?? "wood"; return r.fulfill({ json: RALLY[t].map(([token, best, races], i) => ({ token, best, races, wins: 0, you: t === "wood" && i === 1 })), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  await p.addInitScript((played) => {
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)), d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const week = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest");
    put("fini.account.guest.v1", { hand: [1081, 2078, 1024, 1068, 1052, 1563, 1145, 10, 1207, 121], starters: [1081, 2078, 1024], bench: [1068, 1052, 1563, 1145, 10], stars: 183 });
    put("fini.dojo.v2.guest", { matchesWon: 4, matchesLost: 7, xpByToken: {}, league: played ? { week, rung: 0, points: 15, battles: 11, wins: 4, packs: played === 2 ? 2 : 0, last: undefined, group: { seat: 1, rivals: [{ seat: 0, points: 53, finis: [1145, 1207, 1081] }, { seat: 2, points: 0, finis: [1046, 1081, 1077] }] } } : { week, rung: 0, points: 0, battles: 0, wins: 0 } });
  }, played);
  if (k === "film") await p.addInitScript(() => { let now = 1000, id = 0, q = new Map(); performance.now = () => now; window.requestAnimationFrame = (f) => { q.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => q.delete(i); window.step = (ms) => { now += ms; const go = [...q.values()]; q.clear(); go.forEach((f) => f(now)); }; });
  try {
    await p.goto(`http://localhost:5199/leaderboard${q}`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector(".board-sky canvas", { timeout: 60000 });
    if (k === "film") {
      const dir = `/tmp/${name}`; fs.mkdirSync(dir, { recursive: true }); let n = 0;
      const shoot = async (secs) => { for (let i = 0; i < secs * 24; i++) { await p.evaluate(() => window.step(1000 / 24)); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92, timeout: 90000 }); } };
      const ready = async () => { for (let i = 0; i < 14; i++) { await p.evaluate(() => window.step(0)); await p.waitForTimeout(1200); } };
      const from = process.env.FILM ?? "battle";
      if (from !== "battle") { await p.goto("http://localhost:5199/leaderboard?track=" + from); await p.waitForSelector(".board-sky canvas"); }
      await ready(); await shoot(+(process.env.SECS ?? 5)); console.log(name, "filmed", n); await c.close(); return;
    }
    const say = p.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => /characters\/.*glb/.test(r.name)).length >= 3, null, { timeout: 20000 }).catch(() => {}); await say; await p.waitForTimeout(WAIT);
    if (down) { await p.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), down); await p.waitForTimeout(1500); }
    if (k === "full") { await p.locator(".treats").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 90, behavior: "instant" })); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/${name}-pack.jpg`, type: "jpeg", quality: 90 }); await p.locator(".treats__open").dispatchEvent("click"); await p.waitForTimeout(3500); const packs = await p.evaluate(() => JSON.parse(localStorage.getItem("fini.dojo.v2.guest")).league.packs); console.log(packs === 1 ? "PASS" : "FAIL", "one pack used, saved", packs); }
    await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }); console.log(name, "ok");
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); }
  await c.close();
}));
await b.close();
