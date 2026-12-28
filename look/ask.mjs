import { execSync } from "node:child_process"; import { writeFileSync, readdirSync, readFileSync } from "node:fs"; import { createHash } from "node:crypto";
const sh = (c) => execSync(c).toString(), wait = (n) => new Promise((r) => setTimeout(r, n)), out = [];
try {
  sh("adb shell am start -W -n boo.fini.widget/.MainActivity");
  let ws; for (let i = 0; i < 40 && !ws; i++) try { sh(`adb forward tcp:9333 localabstract:webview_devtools_remote_${sh("adb shell pidof boo.fini.widget").trim()}`); const p = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((p) => p.type === "page"); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((a, b) => { w.onopen = a; w.onerror = b; }); ws = w; } catch { await wait(1500); }
  let n = 0; const page = (expression) => new Promise((r) => { const id = ++n; ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id === id) r(d.result?.result?.value ?? JSON.stringify(d.result)); }); ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true } })); });
  await wait(4000);
  out.push("status " + await page("FiniNative.status()"));
  out.push("press " + await page("FiniNative.stickers()"));
  await wait(8000);
} catch (e) { out.push(String(e.stack)); }
const log = sh("adb logcat -d -s STANDIN:* AndroidRuntime:E"); out.push(log);
for (const f of readdirSync("widget/stickers/app/stickers").filter((f) => f !== "contents.json")) out.push((log.includes(createHash("md5").update(readFileSync("widget/stickers/app/stickers/" + f)).digest("hex") + " " + f) ? "same " : "DIFFERENT ") + f);
writeFileSync("look/phone.txt", out.join("\n")); console.log(out.join("\n"));
process.exit(0);
