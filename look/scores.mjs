// Temporary: finds each of our teams at SportScore, and who is playing now.
import fs from "node:fs";
const B = "https://sportscore.com/api/", ours = JSON.parse(fs.readFileSync("look/teams.json")), zz = (ms) => new Promise((f) => setTimeout(f, ms));
const get = async (p) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(B + p, { signal: AbortSignal.timeout(15000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {} await zz(1500); } return undefined; };
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i").replace(/&amp;|&/g, " and ").replace(/\b(fc|afc|cf|sc|the)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const REST = /\bU-?\d\d\b|\(R\)|\bWomen|\(W\)|\b(XI|Reserves?|Youth|II|B|Academy|Legends)$/i, found = {}, odd = [], today = new Map(), soon = 1.7e7;
const list = [...ours]; let first = true;
await Promise.all(Array.from({ length: 6 }, async () => { while (list.length) {
  const [value, name, sport, also, group] = list.shift(), path = sport === "soccer" ? "football" : "basketball"; let best = null, seen = [];
  for (const q of [name, ...also]) { const r = await get(`v1/search/?limit=8&sport=${path}&q=${encodeURIComponent(q)}`); if (first) { first = false; console.log("SEARCH", JSON.stringify(r).slice(0, 700)); }
    const t = (r?.teams ?? []).filter((x) => group === "WNBA" ? !REST.test(x.name.replace(/women|\(w\)/i, "")) : !REST.test(x.name)); seen.push(...t.slice(0, 4).map((x) => `${x.name}=${x.slug}`)); best = t.find((x) => [name, ...also].some((n) => plain(n) === plain(x.name))); if (best) break; }
  const slug = best?.slug ?? seen[0]?.split("=")[1]; if (!slug) { odd.push([value, "none"]); continue; }
  const m = (await get(`widget/team/?limit=20&sport=${path}&slug=${slug}`))?.matches ?? [], now = Date.now(), done = m.filter((x) => x.status === "finished");
  found[value] = slug; if (!best || !m.length) odd.push([value, best ? "same" : "guess", slug, m.length, [...new Set(m.map((x) => x.competition))].slice(0, 2).join("/"), seen.join(",")].join("|"));
  else if (!done.length || now - Date.parse(done[0].time) > 6e9) odd.push([value, "quiet", slug, done[0]?.time].join("|"));
  for (const x of m) { const t = Date.parse(x.time); if (t < now + 3.6e6 && now - t < soon && x.status !== "finished") today.set(slug, path); if (!["finished", "upcoming"].includes(x.status)) console.log("STATUS", x.status, x.status_text, x.live_minute, x.time, x.home, x.home_score, x.away_score, x.away); }
} }));
console.log("SLUGS " + JSON.stringify(found)); console.log("ODD\n" + odd.join("\n")); console.log("TODAY", [...today.keys()].join());
for (let i = 0; i < 5 && today.size; i++) { for (const [slug, path] of today) { const now = Date.now(), m = ((await get(`widget/team/?limit=20&sport=${path}&slug=${slug}`))?.matches ?? []).filter((x) => { const t = Date.parse(x.time); return t < now + 3.6e6 && now - t < soon; }); for (const x of m) console.log("NOW", new Date().toISOString().slice(11, 19), x.home, x.home_score, x.away_score, x.away, x.status, x.status_text, x.live_minute, x.time.slice(11, 16)); } await zz(60000); }
