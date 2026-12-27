import { moodSourceById } from "../../src/lib/moodSources";
const src = moodSourceById("sports")!;
for (const team of ["Manchester United", "Brighton and Hove Albion", "Los Angeles Galaxy", "Kansas City Chiefs", "Los Angeles Lakers", "Las Vegas Aces", "New York Yankees", "Toronto Maple Leafs", "Alabama Crimson Tide football", "Duke Blue Devils basketball", "Inter Miami", "Philadelphia Eagles", "Boston Celtics"]) {
  try { const r = await src.resolve({ team }); console.log(team, "=>", JSON.stringify(r)); } catch (e) { console.log(team, "=> FAILED", String(e)); }
  await new Promise((r) => setTimeout(r, 7000));
}
