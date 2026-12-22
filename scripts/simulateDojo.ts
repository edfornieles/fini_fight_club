// npx vite-node scripts/simulateDojo.ts
import { newDojoRun, stepDojo } from "../src/game/dojo";
import { familyMultiplier } from "../src/game/dojo/matchups";

for (const policy of ["skip", "first", "coach", "scout"]) {
  let cups = 0,
    total = 0,
    longest = 0;
  for (let seed = 1; seed <= 500; seed++) {
    let r = newDojoRun(seed);
    while (r.phase === "camp" && r.round < 50) {
      if (policy === "scout") {
        const rival = r.rival[0];
        const scores = r.team.map(
          (u) =>
            Math.round(u.atk * familyMultiplier(u.family, rival.family)) *
            Math.ceil(u.hp / Math.round(rival.atk * familyMultiplier(rival.family, u.family))),
        );
        r = stepDojo(r, { type: "swap", from: scores.indexOf(Math.max(...scores)), to: 0 });
      }
      if (policy !== "skip") {
        const priority = ["chili", "honey", "berry", "cheer", "acorn", "lucky_charm", "chamomile", "fizzy_pop"];
        const order = r.shop.map((o, i) => ({ i, rank: priority.indexOf(o!.item.id) }));
        if (policy !== "first") order.sort((a, b) => a.rank - b.rank);
        for (const { i, rank } of order) {
          if (policy !== "first" && rank < 0) continue;
          r = stepDojo(r, { type: "buy", offerIndex: i, targetIndex: 0 });
        }
      }
      r = stepDojo(stepDojo(r, { type: "fight" }), { type: "continue" });
    }
    if (r.phase === "camp") throw Error("Tournament did not finish");
    cups += Number(r.phase === "won");
    total += r.round;
    longest = Math.max(longest, r.round);
  }
  console.log({ policy, cups, meanRounds: total / 500, longest });
}
