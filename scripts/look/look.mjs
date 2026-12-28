// Temporary: films a set against a friend on two screens, with the real Finiboos.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const FPS = Number(process.env.FPS ?? 20), part = process.argv[2] ?? "versus", CODE = { versus: "qs24jg92wu", party: "r7sbybek47" }[part], WAIT = Number(process.env.WAIT ?? 9000), url = "http://localhost:5199/versus#" + CODE;
for (const d of ["shots", "frames", "framesB"]) fs.mkdirSync(d, { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
const account = (team) => JSON.stringify({ hand: [...team, ...ids.filter((x) => !team.includes(x) && x !== 1020)].slice(0, 10), starters: team, bench: [], stars: 250 });
const p = await c.newPage(); let q;
await p.clock.install();
await p.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, { "fini.account.active": "guest", "fini.account.guest.v1": account([1077, 1068, 1052]), cute_tos_accepted_v1: "1" });
const watch = (x, n) => x.on("pageerror", (e) => /Could not load/.test(e.message) || console.log("PAGEERR", n, e.message.slice(0, 200)));
watch(p, "you");
// A quick rehearsal of the steps, drawing nothing.
if (process.env.QUIET) { await c.route("**/fini-assets/**", (r) => r.abort()); await c.addInitScript(() => { for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[k] = () => {}; }); }
const both = (f) => Promise.all([f(p, "you"), f(q, "friend")]);
const on = (x, name) => x.getByRole("button", typeof name === "string" ? { name, exact: true } : { name }).first().dispatchEvent("click", {}, { timeout: 60000 });
const calm = async (x, ms) => { await x.waitForLoadState("networkidle", { timeout: WAIT * 4 }).catch(() => {}); await x.waitForTimeout(ms); };
const snap = (n) => both((x, w) => x.screenshot({ path: `shots/${part}-${n}-${w}.jpg`, type: "jpeg", quality: 88, timeout: 90000 }));
let i = 0;
const freeze = async () => {
  // A slow machine may be past the moment by the time it is asked to stop there.
  for (let k = 0; ; k++) try { return await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 6000); } catch (e) { if (k > 6) throw e; }
};
/** Keeps a kart on the road with a thumb on the glass. */
const held = new Set();
const steer = async (x) => {
  const want = await x.evaluate(async () => {
    const r = window.rally; if (!r || r.finished) return null;
    const { courses } = await import("/src/game/rally/course.ts"), k = r.cars[0];
    return Math.max(-1, Math.min(1, -k.lane / 3 + courses[r.track].bend(k.distance + 8) * 22));
  });
  if (want === null) return;
  if (!held.has(x)) { held.add(x); await x.mouse.move(110, 560); await x.mouse.down(); }
  await x.mouse.move(110 + want * 40, 560);
};
const pair = async (s, drive) => {
  for (let k = 0; k < s * FPS; k++) {
    if (drive) await both(steer);
    await p.clock.runFor(1000 / FPS);
    const n = String(i++).padStart(4, "0");
    await both((x, w) => x.screenshot({ path: `${w === "you" ? "frames" : "framesB"}/${n}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }));
  }
};
/** Lets the clock run without filming, until something is there on both. */
const until = async (sel, step = 500, most = 160) => { for (let k = 0; k < most; k++) { if ((await both((x) => x.locator(sel).count())).every(Boolean)) return; await p.clock.runFor(step); await p.waitForTimeout(80); } throw new Error("never saw " + sel); };
const nearEnd = (x, back) => x.evaluate(async (back) => { const { finish } = await import("/src/game/rally/race.ts"); Object.assign(window.rally.cars[0], { distance: finish - back, lane: 0 }); }, back);
/** A thumb for the small games: `x` plays, whatever is on screen. */
const play = async (x, k) => {
  const says = await x.locator(".party-says").innerText({ timeout: 2000 }).catch(() => "");
  const pad = x.locator(".party-pad"), berries = x.locator(".party-berries button:not(:disabled)");
  if (await berries.count()) { if (k % 14 === 13) await berries.nth((k * 7) % 3).dispatchEvent("click"); return; }
  if (!(await pad.count())) return;
  if (/Hold/.test(await pad.innerText())) {
    const go = /steps/.test(says), id = 1;
    if (go !== held.has(x)) { await pad.evaluate((b, [go, id]) => { b.setPointerCapture = () => {}; b.dispatchEvent(new PointerEvent(go ? "pointerdown" : "pointerup", { bubbles: true, pointerId: id })); }, [go, id]); go ? held.add(x) : held.delete(x); }
  } else if (Number(says.match(/^\+(\d+)/)?.[1] ?? 0) > 11 + (k % 9)) await pad.dispatchEvent("pointerdown");
};
async function party(film, kind) {
  await both((x) => x.locator(".party").waitFor({ timeout: 60000 }));
  if (film) { await p.clock.resume(); await both((x) => calm(x, WAIT)); await freeze(); await pair(1.6); await snap(kind + "-1"); }
  await on(p, film ? "Play" : /^Watch/); await on(q, /^Watch/); await p.waitForTimeout(500);
  if (film) for (let k = 0; k < 24 * FPS && !(await p.locator(".is-big[role=status]").count()); k++) { await play(p, k); await pair(1 / FPS); if (k === 8 * FPS || k === 15 * FPS) await snap(`${kind}-${k === 8 * FPS ? 2 : 3}`); }
  for (let k = 0; k < 900 && !(await both((x) => x.locator(".is-big[role=status]").count())).every(Boolean); k++) { if (film) await play(p, k); await p.clock.runFor(100); await p.waitForTimeout(20); }
  held.clear(); if (film) { await pair(2); await snap(kind + "-4"); }
}
const isRace = () => p.locator(".race-go").count();
async function race(film) {
  await both((x) => x.locator(".race-go").waitFor({ timeout: 60000 }));
  if (film) { await p.clock.resume(); await both((x) => calm(x, WAIT)); await freeze(); await pair(1.2); await snap("race-1"); }
  await on(p, "Ready"); if (film) await pair(0.8); await on(q, "Ready"); await p.waitForTimeout(300);
  if (film) { await pair(5); await pair(7, true); await snap("race-2"); }
  else for (let k = 0; k < 60 && !(await both((x) => x.evaluate(() => window.rally?.elapsed > 0.3))).every(Boolean); k++) { await p.clock.runFor(300); await p.waitForTimeout(60); }
  await nearEnd(p, 55); await nearEnd(q, 78); if (film) { await pair(4.5, true); await snap("race-3"); }
  await until(".race-go:not(:disabled)"); for (const x of held) await x.mouse.up(); held.clear(); if (film) { await pair(2.2); await snap("race-4"); }
}
async function battle(film) {
  await both((x) => x.locator(".coach").first().waitFor({ timeout: 60000 }));
  if (film) { await p.clock.resume(); await both((x) => calm(x, WAIT)); await freeze(); await pair(1); await on(p, "Wave"); await pair(1.2); await snap("battle-1"); }
  await on(p, "Ready"); if (film) await pair(0.6); await on(q, "Ready"); await p.waitForTimeout(500);
  if (film) { await pair(6); await on(q, /Block/); await on(p, /Strike/); await pair(4); await snap("battle-2"); }
  await until(".is-over", 700); if (film) { await pair(2); await snap("battle-3"); }
}
try {
  await p.goto(url); await p.locator(".versus").waitFor({ timeout: 60000 }); await calm(p, WAIT);
  await p.evaluate((a) => (localStorage["fini.account.guest.v1"] = a), account([1207, 1034, 1214]));
  q = await c.newPage(); watch(q, "friend");
  await q.goto(url + "/v1.1077.4.6.first_bounce.1.-~1068.4.8.tea_time.1.-~1052.3.9.shell_up.1.-"); await q.locator(".versus").waitFor({ timeout: 60000 }); await p.getByRole("button", { name: "Start" }).waitFor({ timeout: 60000 }); await calm(q, WAIT);
  await freeze(); await pair(2.6); await snap("1"); await on(p, "Start"); await p.waitForTimeout(500);
  const filmed = {};
  for (let g = 0; g < 9; g++) {
    await until(".race-go, .coach"); const small = await p.evaluate(() => document.querySelector(".party")?.className.match(/is-(statues|chestnut|berries)/)?.[1]), kind = small ?? ((await isRace()) ? "race" : "battle"); console.log("game", g + 1, kind, i);
    await (small ? party : kind === "race" ? race : battle)(!filmed[kind] && (part === "party") === !!small, kind); filmed[kind] = true;
    await both((x) => on(x, "Next")); await p.clock.runFor(300); await p.waitForTimeout(400); await p.clock.runFor(300);
    if (await p.locator(".versus").count()) break;
  }
  await until(".versus"); await p.clock.resume(); await both((x) => calm(x, WAIT)); await freeze(); await pair(3); await snap("end");
  console.log("frames", i, await both((x) => x.locator(".fight-title").innerText()));
} catch (e) { console.log("FAIL", e.message.slice(0, 400)); if (q) await snap("FAIL").catch(() => {}); process.exitCode = 1; }
await b.close();
