/** What each of your Finis did in one battle, read from its frames. */
import type { DojoBattleResult } from "./types";

export interface FiniBattleStats { fought: boolean; damage: number; knockouts: number; best: number; megas: number; fainted: boolean }

export function battleStats(battle: DojoBattleResult): Record<string, FiniBattleStats> {
  const frames = battle.frames ?? [];
  const out: Record<string, FiniBattleStats> = {};
  if (!frames.length) return out;
  for (const u of frames[0].you) out[u.name] = { fought: false, damage: 0, knockouts: 0, best: 0, megas: 0, fainted: false };
  frames.forEach((f, i) => {
    const prev = frames[i - 1];
    if (prev) {
      const lead = prev.you.find((u) => u.hp > 0);
      if (lead && out[lead.name]) out[lead.name].fought = true;
    }
    for (const h of f.hits) {
      const s = h.targetSide === "them" ? out[h.attacker] : undefined;
      if (!s) continue;
      s.damage += h.damage;
      s.best = Math.max(s.best, h.damage);
      if (h.mega) s.megas++;
    }
    if (!prev) return;
    f.them.forEach((u, k) => {
      if (u.hp > 0 || prev.them[k].hp <= 0) return;
      const last = [...f.hits].reverse().find((h) => h.targetSide === "them" && h.target === u.name);
      if (last && out[last.attacker]) out[last.attacker].knockouts++;
    });
    f.you.forEach((u, k) => { if (u.hp <= 0 && prev.you[k].hp > 0 && out[u.name]) out[u.name].fainted = true; });
  });
  return out;
}
