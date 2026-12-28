/** Once only: which number TheSportsDB gives each of our teams. Slowly, one question at a time. */
import { writeFileSync } from "node:fs";
import { FACTS, sportOf } from "../../src/components/three/football/sports";
import { PICKS, plain, teamCalled } from "../../src/components/three/football/teams";
const rest = (s: number) => new Promise((r) => setTimeout(r, s * 1000)), out: Record<string, unknown> = {}, seen = new Map<string, any[]>();
const [part, of] = process.argv.slice(-2).map(Number);
async function find(q: string): Promise<any[]> {
  if (seen.has(q)) return seen.get(q)!;
  for (let i = 0; i < 6; i++) {
    await rest(2.6);
    const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(q)}`).catch(() => null);
    if (r?.ok) { const t = ((await r.json())?.teams ?? []) as any[]; seen.set(q, t); return t; }
    await rest(35);
  }
  return [];
}
for (const p of PICKS.filter((_, i) => i % of === part)) {
  const sport = p.sports[0], nick = p.name.replace(`${p.team.ask} `, ""), tries = p.team.ask ? [p.team.ask, p.name, `${p.team.ask} ${FACTS[sport].db}`, `${p.name} ${sport === "gridiron" ? "Football" : "Basketball"}`, nick] : [p.name, ...p.team.also];
  const others: string[] = []; let it: any = null;
  for (const q of tries) {
    const all = await find(q);
    it = all.find((t) => sportOf(t.strSport) === sport && teamCalled(t.strTeam, sport) === p.team);
    if (it) break;
    others.push(`${q}: ${all.map((t) => `${t.strTeam}/${t.strSport}/${t.strLeague}/${t.idTeam}`).join("; ")}`);
  }
  out[p.value] = it ? { id: it.idTeam, name: it.strTeam, league: it.strLeague, gender: it.strGender, tried: others.length } : { others };
}
writeFileSync(`widget/shots/names-${part}.json`, JSON.stringify(out, null, 0));
void plain;
