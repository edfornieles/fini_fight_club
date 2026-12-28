/** Has the same made-up talks with a live Finiboo as a guest, and says how long each answer took.
 *  node scripts/chat/time.mjs https://fini.boo [out.json]
 *  Each message counts against the free ones for this network (60 a day). No account, nothing is kept. */
import { readFileSync, writeFileSync } from "node:fs";
const [site = "https://fini.boo", out = "chat-times.json"] = process.argv.slice(2);
const talks = JSON.parse(readFileSync(new URL("./talks.json", import.meta.url), "utf8")), all = {};
for (const [who, { fini, q }] of Object.entries(talks)) {
  const history = [];
  all[who] = [];
  for (const text of q) {
    history.push({ role: "user", text });
    const from = performance.now(), ms = () => Math.round(performance.now() - from);
    const r = await fetch(`${site}/api/bud-chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fini, history, parts: true }) });
    let first = 0, body = "";
    for await (const bit of r.body) { first ||= ms(); body += Buffer.from(bit).toString(); }
    const last = JSON.parse(body.trim().split("\n").at(-1) || "{}");
    const row = { text, reply: last.text ?? last.error ?? null, status: r.status, first, done: ms(), region: r.headers.get("x-vercel-id") };
    all[who].push(row);
    console.log(`${who}  ${String(row.first).padStart(5)} ms  ${String(row.done).padStart(5)} ms  ${row.status}  ${text}\n    ${row.reply}`);
    if (r.status !== 200) break;
    if (last.text) history.push({ role: "assistant", text: last.text });
  }
}
writeFileSync(out, JSON.stringify(all, null, 1));
const done = Object.values(all).flat().filter((r) => r.status === 200), mid = (k) => done.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(done.length / 2)];
console.log(`\nMiddle of ${done.length}: first words ${mid("first")} ms, whole answer ${mid("done")} ms`);
