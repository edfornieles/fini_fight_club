import { moodSourceById } from "../../src/lib/moodSources";
const src = moodSourceById("sports")!, rest = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
for (const team of ["Las Vegas Aces", "Alabama Crimson Tide football", "Duke Blue Devils basketball", "Inter Miami", "New York Yankees", "Toronto Maple Leafs", "Philadelphia Eagles", "Boston Celtics", "Notre Dame Fighting Irish football", "Paris SG", "Wolverhampton Wanderers", "Texas Longhorns football"]) {
  for (let i = 0; i < 4; i++) {
    const r = await src.resolve({ team });
    if (/Couldn't check/.test(r.headline ?? "")) { await rest(60); continue; }
    console.log(team, "=>", JSON.stringify(r)); break;
  }
  await rest(15);
}
