// Temporary: photographs the daily gift and the second day with the real characters.
import { chromium } from "playwright"; import fs from "node:fs";
fs.mkdirSync("look/out", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const D = 864e5, now = Date.now(), dayOf = (n) => new Date(now + n * D).toISOString().slice(0, 10);
for (const spec of process.argv.slice(2)) {
  const [size, tokenS, kind = "day3"] = spec.split("_"), [w, h, s] = size.split("x").map(Number), token = Number(tokenS), phone = w < 821, name = spec;
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: s, isMobile: phone, hasTouch: phone, timezoneId: "Europe/London" }), p = await c.newPage(); p.setDefaultTimeout(process.env.CHROME ? 12000 : 30000);
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 300)));
  p.on("console", (m) => m.type() === "error" && console.log(name, m.text().slice(0, 200)));
  let turns = 0;
  await p.route("**/api/bud-chat", (r) => { turns++; const { fini } = r.request().postDataJSON(); console.log(name, "asked:", /Today you asked[^"]*"[^"]*"/.exec(fini.surroundings)?.[0] ?? "nothing"); return r.fulfill({ json: { text: ["Then it's two ships. One of them just doesn't know yet.", "I kept a plank once. It felt like keeping the whole boat.", "Ask me again when I've slept on it. I sleep on planks."][turns - 1] ?? "?", remember: null, left: null } }); });
  await p.addInitScript(({ token, kind, now, D, y, y2 }) => {
    if (localStorage.getItem("looked")) return; localStorage.setItem("looked", "1");
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)), team = [token, 2078, 1024, 1029].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.v1", { hand: [...new Set([...team, 1077, 1029, 1081, 1046, 1045, 121, 1083, 1179, 1095, 1214])].slice(0, 10), starters: team, bench: [], stars: 183 }); put("fini.account.guest.bestBud", String(token));
    put("fini.dojo.v2.guest", { history: [{ at: now - D * 0.9, outcome: "you", rival: "Mossbeard", round: 3, star: token, ids: team, ko: {} }], races: [] });
    const streak = { day3: 2, day5: 4, day7: 6 }[kind] ?? 0;
    put("fini.account.guest.home", { home: { begun: true, treats: { berry: 3 }, gift: streak ? { day: y, streak } : { day: "", streak: 0 }, seen: streak ? now - D : null }, waiting: [], joined: false });
  }, { token, kind, now, D, y: dayOf(-1), y2: dayOf(-2) });
  const shot = (n) => p.screenshot({ path: `look/out/${name}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
  try {
    await p.goto((process.env.AT ?? "http://localhost:5200") + "/?sky=day", { waitUntil: "domcontentloaded" });
    await p.waitForFunction((t) => performance.getEntriesByType("resource").some((r) => r.name.includes(`${t}.glb`)), token, { timeout: process.env.CHROME ? 3000 : 40000 }).catch(() => console.log(name, "model missing"));
    await p.waitForTimeout(process.env.CHROME ? 9000 : 16000);
    console.log(name, "says:", await p.locator(".home-says").innerText()); await shot(1);
    await p.locator(".home-hero__gift").evaluate((e) => e.click()).catch((e) => console.log(name, "no gift", e.message.slice(0, 80)));
    await p.waitForTimeout(900); await shot("2-pop"); await p.waitForTimeout(2500);
    for (let i = 0; i < 6; i++) { const next = p.locator('.home-told button[aria-label="Next"]'); console.log(name, "says:", (await p.locator(".home-says").innerText()).trim()); if (!(await next.count())) break; await next.evaluate((e) => e.click()).catch(() => {}); await p.waitForTimeout(500); }
    await shot("3-question");
    console.log(name, "stars", JSON.parse(await p.evaluate(() => localStorage.getItem("fini.account.guest.v1"))).stars, "gift left:", await p.locator(".home-hero__gift").count());
    for (let i = 0; i < 3 && (await p.locator(".home-chat input").count()); i++) { await p.locator(".home-chat input").fill("It's the same ship, because the crew never left"); await p.keyboard.press("Enter"); await p.waitForTimeout(2500); if (i === 0) await shot("4-answer"); console.log(name, "note:", await p.locator(".talk-note").allInnerTexts()); }
    await p.waitForTimeout(1500); await shot("5-after"); console.log(name, "box:", (await p.locator(".home-chat").innerText()).trim());
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); }
  await c.close();
}
await b.close();
