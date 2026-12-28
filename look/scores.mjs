// Temporary: does SportScore tell the score while a game is on? Asks a few times, some minutes apart.
const B = "https://sportscore.com/api/widget/", get = async (p) => { const r = await fetch(B + p); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, cors: r.headers.get("access-control-allow-origin"), cache: r.headers.get("cache-control"), age: r.headers.get("age"), j, t }; };
const watch = new Map();
for (const sport of ["football", "basketball"]) {
  const r = await get(`matches/?sport=${sport}&limit=50`); console.log(sport, r.s, "cors", r.cors, r.cache, r.age, "keys", Object.keys(r.j ?? {})); const all = r.j?.matches ?? [];
  const by = {}; for (const m of all) by[m.status] = (by[m.status] ?? 0) + 1; console.log(all.length, JSON.stringify(by)); console.log(JSON.stringify(all[0]));
  const now = Date.now(); for (const m of all.filter((m) => !/finished|postponed|cancel/i.test(m.status) && Date.parse(m.time) < now && now - Date.parse(m.time) < 1.7e7).slice(0, 6)) { console.log("ON", JSON.stringify(m)); if (m.home_slug) watch.set(m.home_slug, sport); }
}
for (let i = 0; i < 6; i++) {
  for (const [slug, sport] of watch) { const r = await get(`team/?limit=20&sport=${sport}&slug=${slug}`), now = Date.now(), m = (r.j?.matches ?? []).filter((m) => Date.parse(m.time) < now && now - Date.parse(m.time) < 1.7e7); console.log(new Date().toISOString().slice(11, 19), r.s, r.age, slug, m.map((x) => [x.home, x.home_score, x.away_score, x.away, x.status, x.minute ?? x.status_text ?? "", x.time].join(" ")).join(" ; ") || "not listed"); }
  if (!watch.size) break; await new Promise((f) => setTimeout(f, 80000));
}
for (const s of ["arsenal", "los-angeles-lakers", "manchester-united"]) { const r = await get(`team/?limit=20&sport=${s.includes("lakers") ? "basketball" : "football"}&slug=${s}`); console.log(s, r.s, (r.j?.matches ?? []).map((m) => [m.time?.slice(0, 16), m.home, m.home_score, m.away_score, m.away, m.status].join(" ")).join(" ; ") || r.t.slice(0, 200)); }
