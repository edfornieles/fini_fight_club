// Temporary: asks SportScore again, slowly, about the teams it gave nothing for.
import fs from "node:fs";
const B = "https://sportscore.com/api/", read = (f) => JSON.parse(fs.readFileSync("look/" + f)), slugs = read("slugs.json"), again = read("again.json"), sport = Object.fromEntries(read("teams.json").map((t) => [t[0], t[2] === "soccer" ? "football" : "basketball"])), zz = (ms) => new Promise((f) => setTimeout(f, ms)), codes = {};
const get = async (p) => { try { const r = await fetch(B + p, { signal: AbortSignal.timeout(15000) }); codes[r.status] = (codes[r.status] ?? 0) + 1; if (r.status !== 200) { console.log("CODE", r.status, r.headers.get("retry-after"), [...r.headers].filter(([k]) => /limit/i.test(k)).join(";"), (await r.text()).slice(0, 120)); return null; } return await r.json(); } catch (e) { console.log("ERR", e.message); return null; } };
const list = [...again];
await Promise.all([0,1,2,3,4,5].map(async () => { while (list.length) { const v = list.shift(); if (!slugs[v]) continue; const r = await get(`widget/team/?limit=20&sport=${sport[v]}&slug=${slugs[v]}`), m = r?.matches ?? [], d = m.filter((x) => x.status === "finished"); console.log("TEAM", v, slugs[v], r ? m.length : "refused", d.length, d[0]?.time?.slice(0, 10), [...new Set(m.map((x) => x.competition))].slice(0, 3).join("/")); await zz(900); } }));
console.log("CODES", JSON.stringify(codes));
