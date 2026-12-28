/** Once only: which number TheSportsDB gives each of our teams. Slowly, one question at a time. */
import { writeFileSync } from "node:fs";
import { FACTS, sportOf } from "../../src/components/three/football/sports";
import { PICKS, plain, TEAMS, teamCalled } from "../../src/components/three/football/teams";
const rest = (s: number) => new Promise((r) => setTimeout(r, s * 1000)), out: Record<string, unknown> = {}, seen = new Map<string, any[]>();
const [part, of] = process.argv.slice(-2).map(Number), began = Date.now();
const ALL = PICKS;
async function find(q: string): Promise<any[]> {
  if (seen.has(q)) return seen.get(q)!;
  for (let i = 0; i < 6; i++) {
    await rest(6);
    const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(q)}`).catch(() => null);
    if (r?.ok) { const t = ((await r.json())?.teams ?? []) as any[]; seen.set(q, t); return t; }
    console.log("wait", q); await rest(61);
  }
  return [];
}
for (const p of ALL.filter((p) => TEAMS.indexOf(p.team) % of === part)) {
  const sport = p.sports[0], tries = p.team.ask ? [p.team.ask, p.name, `${p.team.ask} ${FACTS[sport].db}`, `${p.team.ask} ${sport === "gridiron" ? "Football" : "Basketball"}`] : [p.name, ...p.team.also];
  if (Date.now() - began > 40 * 60_000) { console.log("OUT OF TIME at", p.value); break; }
  const others: string[] = []; let it: any = null;
  for (const q of tries) {
    const all = await find(q);
    it = all.find((t) => sportOf(t.strSport) === sport && teamCalled(t.strTeam.replace(/ (basketball|football|men|mens|men.s)\b/gi, ""), sport) === p.team && !/women|female/i.test(p.team.group === "WNBA" ? "" : `${t.strTeam} ${t.strGender}`));
    if (it) break;
    others.push(`${q}: ${all.map((t) => `${t.strTeam}/${t.strSport}/${t.strLeague}/${t.idTeam}`).join("; ")}`);
  }
  out[p.value] = it ? { id: it.idTeam, name: it.strTeam, league: it.strLeague, gender: it.strGender, tried: others.length } : { others };
  console.log(p.value, JSON.stringify(out[p.value]).slice(0, 200));
  writeFileSync(`widget/shots/names-${part}.json`, JSON.stringify(out, null, 0));
}
void plain;
