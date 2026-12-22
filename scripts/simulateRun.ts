// npx vite-node scripts/simulateRun.ts
import { ACTIVE_SLOTS, newRun, step, level, type Run } from "../src/game/run";
import { roleDamageMultiplier } from "../src/game/familyRoles";

function shop(r: Run) {
  for (let j = 0; j < 24 && r.gold >= 3; j++) {
    const moves = r.shop
      .map((o, i) => {
        if (!o) return;
        const f = o.item;
        if ("clan" in f) {
          const match = r.slots.findIndex((x, k) => k < ACTIVE_SLOTS && x?.clan === f.clan && level(x) < 3);
          const blank = r.slots.indexOf(null);
          if (blank >= 0 && blank < ACTIVE_SLOTS) return { i, to: blank, score: 10 + f.tier };
          if (match >= 0) return { i, to: match, score: 5 };
        } else {
          const to = r.slots.findIndex(
            (x, k) => x && k < ACTIVE_SLOTS && !(f.name === "Honey" && x.honey) && !(f.name === "Acorn" && x.shield),
          );
          if (to >= 0) return { i, to, score: f.name === "Acorn" ? 7 : f.name === "Strawberry" ? 4 : 2 };
        }
      })
      .filter((x) => !!x)
      .sort((a, b) => b.score - a.score);
    const move = moves[0];
    r = step(r, move ? { type: "buy", ...move } : { type: "refresh" });
  }
  return r;
}

// A visible-information policy. Lead with the best damage trade against
// either exposed end, while leaving the existing support order intact.
function scout(r: Run) {
  let best = -Infinity;
  let move = r;
  for (const plan of ["rally", "guard", "flank"] as const) {
    const enemy = plan === "flank" ? r.ghost.at(-1)! : r.ghost[0];
    for (let i = 0; i < ACTIVE_SLOTS; i++) {
      const f = r.slots[i];
      if (!f) continue;
      const outgoing = Math.round(
        (f.atk + f.boost + Number(plan === "rally")) * roleDamageMultiplier(f.role, enemy.role),
      );
      const incoming = Math.round(enemy.atk * roleDamageMultiplier(enemy.role, f.role));
      const turns = Math.ceil(f.hp / incoming) + Number(f.shield || plan === "guard");
      const score =
        Math.min(enemy.hp, turns * outgoing) -
        Math.min(
          f.hp,
          incoming * Math.max(0, Math.ceil(enemy.hp / outgoing) - Number(f.shield || plan === "guard")),
        ) +
        Number(plan === "rally") * 2;
      if (score > best) {
        best = score;
        move = step(step(r, { type: "swap", i, to: 0 }), { type: "plan", plan });
      }
    }
  }
  return move;
}

for (const play of ["idle", "rally", "guard", "flank", "scout"]) {
  let wins = 0,
    total = 0,
    turns = 0,
    beats = 0;
  const n = 500;
  for (let seed = 1; seed <= n; seed++) {
    let r = newRun(seed);
    while (r.phase === "shop" && r.turn < 50) {
      if (play !== "idle") r = shop(r);
      if (play === "scout") r = scout(r);
      if (play === "guard" || play === "flank") r = step(r, { type: "plan", plan: play });
      r = step(r, { type: "fight" });
      beats += r.battle!.frames.length - 2;
      turns++;
      r = step(r, { type: "continue" });
    }
    wins += Number(r.phase === "won");
    total += r.trophies;
  }
  console.log({ play, wins, n, trophies: total / n, turns: turns / n, clashes: beats / turns });
}
