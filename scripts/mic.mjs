// Temporary: speaks a real sentence into a virtual microphone and waits for the Finiboo's answer.
import { chromium } from "playwright";
import { execFile } from "node:child_process";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const out = [], log = (...a) => { const s = a.join(" "); console.log(s); out.push(s); };
const store = { "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand: [1207, 1083, 1095, 1068, 121, 1077, 1034, 1004, 1029, 1052], starters: [1207, 1083, 1095], bench: [], stars: 683 }), "fini.account.guest.bestBud": "1207", cute_tos_accepted_v1: "1", "fini.voice.muted": "1" };
const policy = JSON.parse(fs.readFileSync("vercel.json")).headers.flatMap((h) => h.headers).find((h) => h.key === "Permissions-Policy").value;
async function run(name, channel, url, header, wav = "say.wav") {
  let c;
  try { c = await chromium.launchPersistentContext(`/tmp/profile-${name}`, { channel, headless: false, viewport: { width: 1200, height: 800 }, args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); } catch (e) { return log(name, "| browser not here:", e.message.slice(0, 100)); }
  try {
    await c.addInitScript((s) => {
      for (const k in s) localStorage.setItem(k, s[k]);
      window.__mic = []; const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) { window.__mic.push("no speech recognition in this browser"); return; }
      const start = R.prototype.start; R.prototype.start = function () { for (const e of ["start", "audiostart", "speechstart", "speechend", "end", "error", "result"]) this.addEventListener(e, (x) => window.__mic.push(e + (x.error ? ":" + x.error : "") + (x.results ? ":" + [...x.results].map((r) => r[0].transcript).join(" ") : ""))); return start.call(this); };
    }, store);
    const p = await c.newPage(); let sent = "", got = "";
    if (header) await p.route((u) => u.pathname === "/", async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, headers: { ...x.headers(), "permissions-policy": header } }); });
    if (url.includes("localhost")) await p.route("**/api/bud-chat", async (r) => { const x = await r.fetch({ url: "https://fini.boo/api/bud-chat" }); await r.fulfill({ response: x }); });
    p.on("request", (r) => { if (r.url().endsWith("/api/bud-chat")) sent = JSON.parse(r.postData()).history.at(-1).text; });
    p.on("response", async (r) => { if (r.url().endsWith("/api/bud-chat")) got = r.status() + " " + (await r.text().catch(() => "")).slice(0, 200); });
    await p.goto(url); if (url.includes("localhost")) { await p.waitForTimeout(3000); await p.evaluate(async () => (await import("/src/state/accountStore.ts")).useAccount.setState({ email: "test" })); } const mic = p.locator('button[aria-label^="Speak to"]').first(); await mic.waitFor({ timeout: 60000 }); await p.waitForTimeout(5000);
    log(name, "| microphone itself:", await p.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then((m) => { m.getTracks().forEach((t) => t.stop()); return "opens"; }, (e) => e.name)));
    await mic.click(); await p.waitForTimeout(1200);
    execFile("paplay", ["--device=mic", wav]); await p.waitForTimeout(2600); await p.screenshot({ path: `shots/mic-${name}-1.jpg`, type: "jpeg", timeout: 60000 }).catch(() => {});
    for (let i = 0; i < 24 && !got; i++) await p.waitForTimeout(1000);
    await p.waitForTimeout(1500); await p.screenshot({ path: `shots/mic-${name}-2.jpg`, type: "jpeg", timeout: 60000 }).catch(() => {});
    log(name, "| browser", c.browser()?.version(), "| events:", (await p.evaluate(() => window.__mic)).join(", "), "| sent:", sent, "| reply:", got, "| on screen:", (await p.locator(".home-says, .bud-bubble, .talk-note").allTextContents()).join(" / "));
  } catch (e) { log(name, "| failed:", e.message.slice(0, 300)); }
  await c.close();
}
const here = "http://localhost:5199/";
await run("live-chrome", "chrome", "https://fini.boo/");
await run("new-old-setting-chrome", "chrome", here, policy.replace("microphone=(self)", "microphone=()"));
await run("new-chrome", "chrome", here, policy);
await run("new-edge", "msedge", here, policy);
await run("new-silence-chrome", "chrome", here, policy, "silence.wav");
fs.writeFileSync("shots/mic.txt", out.join("\n") + "\n");
