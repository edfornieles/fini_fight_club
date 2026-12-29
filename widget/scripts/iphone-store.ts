/** The App Store's pictures, straight from a simulated iPhone: the app and its widget themselves, with real Finiboos, on made-up days
 *  (`iphone.sh store`, after `iphone.sh try` or on a phone with the app on it). iphone-cards.mjs puts them on their coloured cards. */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, closeSync, existsSync, openSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { roster } from "../../src/game/run/roster";
import { favouriteFood, newHome } from "../../src/world/home";

const here = fileURLToPath(new URL("../iphone", import.meta.url)), phone = process.env.PHONE!, LEEDS = "53.79648,-1.54785", kick = new Date(2027, 1, 17, 12).getTime();
const all = [1077, 1068, 1046, 1095, 1003, 1207, 1, 1034, 1179, 2078, 1563, 10, 1083, 1030, 1251], home = newHome();
const weather = (id: number) => [`${id}|weather|${LEEDS}|`, { source: "weather", config: { value: LEEDS, label: "Leeds" } }] as const;
const state = (id: number, link: object) => ({
  // Chosen the day after tomorrow, so it isn't out exploring.
  adult: true, finis: all, favourite: id, met: Math.floor(new Date(2027, 1, 19).getTime() / 60_000), unwrapped: Math.floor(new Date(2027, 1, 17).getTime() / 86_400_000), finds: [], kept: { home, waiting: [], joined: false },
  larder: { day: "", treats: home.treats, loves: Object.fromEntries(all.map((f) => [f, favouriteFood(f)])), fed: {} }, called: Object.fromEntries(all.map((f) => [f, roster.find((r) => r.tokenId === f)?.name ?? "Finiboo"])), links: { [id]: link },
});
type Scene = { at: [number, number]; on?: "widget"; wait?: number; press?: string; state: object; readings?: object };
const sky = (id: number, reading: object) => { const [key, link] = weather(id); return { state: state(id, link), readings: { [key]: { subject: "Leeds", detail: "", series: [], problem: "", ...reading } } }; };
// Nobody could mistake these for real teams.
const game = { kind: "win", us: "Acorn Rovers", foe: "Puddle United", home: true, score: [2, 1], kick: 0, next: kick + 3 * 86_400_000, sleeps: 3, form: "DLWWW", colours: ["#2f6bd8", "#ffd84d"] };
const scenes: Record<string, Scene> = {
  "1-widget": { at: [12, 0], on: "widget", ...sky(1077, { mood: "happy", pose: "rain", headline: "Raining, 9°C", say: "It's raining! I found a leaf AND a puddle!", sky: "rain" }) },
  "2-weather": { at: [12, 0], ...sky(1207, { mood: "thrilled", pose: "snow", headline: "Snowing, 1°C", say: "SNOW! Put your boots on!", sky: "snow" }) },
  "3-team": { at: [12, 0], on: "widget", state: state(1068, { source: "football", config: { value: "acorn", label: "Acorn Rovers", sport: "soccer", colours: "#2f6bd8,#ffd84d" } }), readings: { "1068|football|acorn|soccer": { mood: "happy", pose: "win", subject: "Acorn Rovers", headline: "Beat Puddle United 2-1", detail: "Next: Mitten Rovers, Sat 20 Feb", say: "We WON! I'm doing a lap of the garden!", sky: "", series: [], problem: "", game } } },
  "4-pack": { at: [12, 0], wait: 30, state: { adult: true, finis: [], favourite: 0, links: {}, met: 0 } },
  "5-night": { at: [23, 13], on: "widget", ...sky(1095, { mood: "calm", pose: "sun", headline: "Clear, 4°C", say: "", sky: "clear" }) },
  "6-play": { at: [16, 45], wait: 45, press: "0.935,0.677,5", ...sky(1077, { mood: "happy", pose: "sun", headline: "Clear, 12°C", say: "What a sky! Everybody out!", sky: "clear" }) },
  "7-collection": { at: [12, 0], wait: 40, press: "0.12,0.115,6 0.84,0.23,14", ...sky(1077, { mood: "happy", pose: "sun", headline: "Clear, 12°C", say: "What a sky! Everybody out!", sky: "clear" }) },
};
const shots = process.env.TEST_RUNNER_SHOTS ?? ".", log = `${shots}/store.txt`, tell = (words: string) => { const line = `${new Date().toISOString().slice(11, 19)} ${words}`; console.log(line); appendFileSync(log, `${line}\n`); };
const run = (test: string, env: Record<string, string>) => {
  // Into a file, because waiting for the end of what it says can last for ever: a stuck simulator never lets go of it.
  const said = `${shots}/store-said.txt`, to = openSync(said, "w");
  const r = spawnSync("xcodebuild", ["test-without-building", "-project", "Finiboo.xcodeproj", "-scheme", "Finiboo", "-destination", `id=${phone}`, "-derivedDataPath", "build", `-only-testing:FinibooTests/PhoneTest/${test}`],
    { cwd: here, env: { ...process.env, ...Object.fromEntries(Object.entries(env).map(([k, v]) => [`TEST_RUNNER_${k}`, v])) }, stdio: ["ignore", to, to], timeout: 300_000, killSignal: "SIGKILL" });
  closeSync(to);
  tell(`${test} ${env.SCENE ?? ""} ${r.status === 0 ? "ok" : `FAILED ${r.status} ${r.signal} ${r.error} ${readFileSync(said, "utf8").split("\n").filter((l) => /error:/.test(l)).join("\n").slice(0, 900)}`}`);
};
const only = process.argv.slice(2), two = (n: number) => String(n).padStart(2, "0");
function take(name: string, s: Scene) {
  try { execFileSync("xcrun", ["simctl", "status_bar", phone, "override", "--time", s.at.map(two).join(":").replace("12:00", "12:04"), "--batteryState", "discharging", "--batteryLevel", "100", "--wifiBars", "3", "--cellularMode", "active", "--cellularBars", "4"], { timeout: 30_000, killSignal: "SIGKILL", stdio: "ignore" }); } catch (e) { tell(`the clock wouldn't change: ${e}`); }
  // A busy simulator sometimes won't open the app the first time. (It also turns down 12:00 as a time, though not 12:04.)
  for (let i = 0; i < 2 && !existsSync(`${shots}/store-${name}.png`); i++) run("test7Scene", { SCENE: name, ON: s.on ?? "", WAIT: String(s.wait ?? 75), PRESS: s.press ?? "", FINI_STATE: JSON.stringify(s.state), FINI_READINGS: JSON.stringify(s.readings ?? {}), FINI_SHIFT: String(new Date(2027, 1, 17, ...s.at).getTime() - Date.now()) });
}
// A phone only offers the widgets of an app that has been opened once.
if (!only.length || only.includes("clean")) { take("first", scenes["1-widget"]); run("test6Clean", {}); }
for (const [name, s] of Object.entries(scenes)) if (!only.length || only.includes(name)) take(name, s);
if (Object.keys(scenes).some((name) => (!only.length || only.includes(name)) && !existsSync(`${shots}/store-${name}.png`))) process.exitCode = 1;
