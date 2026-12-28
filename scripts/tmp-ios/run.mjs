import { execSync } from "node:child_process";
import http from "node:http"; import fs from "node:fs";
http.createServer((q, r) => { const v = q.url.slice(1); if (v.endsWith(".js")) return r.end(fs.readFileSync(`/tmp/h/${v}`)); r.setHeader("content-type", "text/html"); r.end(`<meta name=viewport content="width=device-width"><p><button id=late style="font-size:40px">late</button><p><button id=now style="font-size:40px">now</button><p><button id=plain style="font-size:40px">plain</button><script src=/${v}.js></script>`); }).listen(8123);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wd = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:4444${p}`, { method: m, body: b && JSON.stringify(b), headers: { "content-type": "application/json" } }); const j = await r.json(); if (j.value?.error) throw Error(JSON.stringify(j.value).slice(0, 400)); return j.value; };
const s = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": process.argv[2] } } });
console.log("Safari", s.capabilities.browserVersion, s.capabilities["safari:platformVersion"]);
const S = `/session/${s.sessionId}`, js = (c) => wd("POST", `${S}/execute/sync`, { script: `return ${c}`, args: [] });
const tap = async (id) => { const e = await wd("POST", `${S}/element`, { using: "css selector", value: `#${id}` }); await wd("POST", `${S}/element/${Object.values(e)[0]}/click`, {}); };
const two = async (l) => { const a = await js("state()"); await wait(1200); console.log(l.padEnd(44), JSON.stringify(a), "->", JSON.stringify(await js("state()"))); };
const open = (v) => wd("POST", `${S}/url`, { url: `http://localhost:8123/${v}` });
const away = async () => { execSync("xcrun simctl launch booted com.apple.Preferences"); await wait(5000); execSync("xcrun simctl launch booted com.apple.mobilesafari"); await wait(4000); };
for (const v of ["old", "new"]) {
  console.log(`\n== ${v}`);
  try {
    await open(v); await tap("late"); await wait(9500); await two("answer 8 s after the tap");
    await tap("plain"); await wait(500); await two("then a tap anywhere");
    await js("(babble('hello there',7),1)"); await wait(300); await two("then the next answer");
    await open(v); await tap("now"); await wait(500); await two("sound made in the tap");
    await away(); await two("back from another app");
    await js("(babble('hello there',7),1)"); await wait(500); await two("next answer after that");
    await tap("plain"); await wait(500); await two("then a tap anywhere");
  } catch (e) { console.log("FAILED", e.message); }
}
process.exit(0);
