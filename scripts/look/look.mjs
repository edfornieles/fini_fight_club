// Temporary: films the team-ups, the big move, where it turned and the cup of the day, with the real Finiboos.
import { chromium } from "playwright";
import fs from "node:fs";
const part = process.argv[2], FPS = 20, K = "fini.dojo.v2.guest";
fs.mkdirSync("shots", { recursive: true }); fs.mkdirSync("frames", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const team = [1077, 1068, 1052], hand = [...team, ...ids.filter((x) => !team.includes(x) && x !== 1020)].slice(0, 10);
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.clock.install();
await p.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, {
  "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), cute_tos_accepted_v1: "1",
  [K]: JSON.stringify({ xpByToken: Object.fromEntries(team.map((t) => [t, 400])) }) });
p.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 200)));
const shot = (n) => p.screenshot({ path: `shots/${part}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 });
const tap = (l) => l.first().dispatchEvent("click");
const btn = (name) => p.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
const settle = async (ms) => { await p.waitForLoadState("networkidle", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(ms); };
let i = 0;
const roll = async (s) => { for (let k = 0; k < s * FPS; k++) { await p.clock.runFor(1000 / FPS); await p.screenshot({ path: `frames/${String(i++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }); } };
const freeze = () => p.clock.pauseAt(new Date(Date.now() + 90000 + i * 1000));
const PAIRS = { pairs1: [["rider", "moonlit"], ["liftoff", "moonlit"], ["spurt", "meadow"], ["toasted", "meadow"], ["fetch", "sunset"]], pairs2: [["rainbow", "sunset"], ["meteors", "moonlit"], ["ring", "meadow"], ["squire", "sunset"], ["blossom", "meadow"]] };
try {
  await p.goto("http://localhost:5199/run");
  if (PAIRS[part]) {
    for (const [id, tier] of PAIRS[part]) {
      await p.evaluate(async ([id, tier, K]) => {
        const D = await import("/src/game/dojo/index.ts"), { teamUp, between } = await import("/src/game/dojo/teamups.ts"), { roster } = await import("/src/game/run/roster.ts");
        const r0 = roster.filter((f) => f.tokenId !== 1020), t = teamUp(id), a = r0.find((f) => f.family === t.pair[0]), b = r0.find((f) => f.family === t.pair[1]), c = r0.find((f) => !between(f, b) && f !== a && f !== b), T = [a, b, c].map((f) => f.tokenId);
        let r; for (let n = 1; ; n++) { r = D.newDojoRun(n, T, {}, tier); const L = r.rival; if (!between(L[0], L[1]) && !between(L[1], L[2])) break; }
        const acc = JSON.parse(localStorage["fini.account.guest.v1"]); localStorage["fini.account.guest.v1"] = JSON.stringify({ ...acc, starters: T });
        localStorage[K] = JSON.stringify({ ...JSON.parse(localStorage[K]), teamUps: {}, cup: { ...r, entered: true, matched: "generated" } });
      }, [id, tier, K]);
      await p.clock.resume(); await p.reload(); await p.locator(".coach").first().waitFor({ timeout: 60000 }); await settle(9000);
      await tap(btn("Battle")); await p.waitForTimeout(4000); await freeze();
      for (let k = 0; k < 8 && !(await p.locator(".fight-pair").count()); k++) { await tap(p.locator(".fight-says")); await p.clock.runFor(30); }
      await roll(1.3); await shot(id); await roll(1.25);
    }
  } else if (part === "move") {
    const at = await p.evaluate(async (K) => {
      const D = await import("/src/game/dojo/index.ts"), { turningPoint } = await import("/src/game/dojo/turning.ts");
      const T = [1077, 1068, 1052];
      for (let n = 1; n < 20000; n++) {
        const r = { ...D.newDojoRun(n, T, {}, "sunset"), entered: true, matched: "generated" }, f = D.stepDojo(r, { type: "fight" }), F = f.battle.frames;
        if (f.battle.outcome !== "them" || r.rival.some((u) => u.tokenId === 1020)) continue;
        for (let i = 1; i < F.length - 1; i++) {
          const foe = F[i].them.find((u) => u.hp > 0), me = F[i].you.find((u) => u.hp > 0);
          if (!foe || !me || foe.sparks < 100 || me.sparks >= 100) continue;
          const g = D.stepDojo(f, { type: "big", move: { kind: "block", after: i } }), t = turningPoint(g.battle);
          if (g.battle.outcome === "you" && t && /Mega/.test(t.line) && /block/.test(t.line) && t.at < g.battle.frames.length - 1 && g.battle.frames.length < 9) {
            localStorage[K] = JSON.stringify({ ...JSON.parse(localStorage[K]), cup: r }); return i;
          }
          break;
        }
      }
      return -1;
    }, K);
    console.log("block after frame", at);
    await p.reload(); await p.locator(".coach").first().waitFor({ timeout: 60000 }); await settle(9000);
    await tap(btn("Battle")); await p.waitForTimeout(4000); await freeze();
    for (let k = 1; k < at; k++) { await tap(p.locator(".fight-says")); await p.clock.runFor(30); }
    await roll(1); if (at > 0) { await tap(p.locator(".fight-says")); await p.clock.runFor(30); }
    for (let k = 0; k < 80 && !(await p.locator(".big-moves.is-now").count()); k++) await roll(0.1);
    await roll(1); await shot("1"); await tap(btn(/Block/)); await roll(2.4); await shot("2"); await roll(2);
    for (let k = 0; k < 12 && !(await p.locator(".fight-turn, .is-over").count()); k++) { if (await p.locator(".fight-says").count()) await tap(p.locator(".fight-says")); await p.clock.runFor(1200); }
    for (let k = 0; k < 70 && !(await p.locator(".is-over").count()); k++) { await roll(0.1); if (k === 26) await shot("3"); }
    await roll(2); await shot("4");
  } else {
    await settle(9000); await freeze(); await roll(1.6); await shot("1"); await tap(p.locator(".is-today")); await p.clock.resume(); await settle(9000); await freeze(); await roll(1.8);
    await tap(btn("See today's three")); await p.clock.resume(); await settle(9000); await freeze(); await roll(2); await shot("2"); await p.clock.resume();
    for (let r = 1; r <= 3; r++) {
      if (await p.locator(".surprises").count()) { await tap(p.locator(".surprises__three .coach")); await p.waitForTimeout(400); if (await btn("Take something else").count()) await tap(p.locator(".coach")); await p.waitForTimeout(3000); }
      await tap(btn("Battle")); await p.waitForTimeout(500); await tap(btn(/Skip/)); await p.locator(".is-over").waitFor(); await tap(p.locator(".is-over .fight-foot .fb-button--light").last()); await p.waitForTimeout(1200);
    }
    await p.locator(".daily-left").waitFor(); await settle(9000); await freeze(); await roll(2.4); await shot("3");
    const png = await p.evaluate(async (K) => { const { dailyPicture } = await import("/src/lib/dailyPicture.ts"); const b = await dailyPicture(JSON.parse(localStorage[K]).daily, (id) => `/cards/${id}.webp`); return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }, K);
    fs.writeFileSync("shots/daily-picture.png", Buffer.from(png.split(",")[1], "base64"));
    await p.clock.resume(); await tap(btn("Back to the cups")); await p.locator(".cup-more").waitFor(); await tap(p.locator(".cup-more button").nth(1)); await p.waitForTimeout(3000); await shot("4"); await freeze(); await roll(1.6);
  }
  console.log("frames", i);
} catch (e) { console.log("FAIL", e.message.slice(0, 300)); await shot("FAIL").catch(() => {}); process.exitCode = 1; }
await b.close();
