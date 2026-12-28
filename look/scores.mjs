// Temporary: watches Al Ahly's game at SportScore while it is on.
const zz = (ms) => new Promise((f) => setTimeout(f, ms));
for (let i = 0; i < 14; i++) {
  const r = await fetch("https://sportscore.com/api/widget/team/?limit=20&sport=football&slug=al-ahly-fc").then((r) => r.json()).catch((e) => ({ e: e.message })), m = (r.matches ?? []).find((x) => x.time.startsWith("2026-12-28"));
  if (!i) console.log("LIVE-ALL", JSON.stringify(m));
  console.log("LIVE", new Date().toISOString().slice(11, 19), m?.home, m?.home_score, m?.away_score, m?.away, "|", m?.status, "|", m?.status_text, "|", m?.live_minute);
  await zz(40000);
}
