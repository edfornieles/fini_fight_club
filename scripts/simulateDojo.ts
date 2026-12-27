// npx vite-node scripts/simulateDojo.ts
import { newDojoRun, packFor, stepDojo } from "../src/game/dojo";
import { familyMultiplier } from "../src/game/dojo/matchups";

for (const policy of ["skip", "coach", "scout"]) {
  let cups = 0,
    total = 0,
    longest = 0;
  for (let seed = 1; seed <= 500; seed++) {
    let r = newDojoRun(seed);
    if (policy !== "skip") r = { ...r, bag: packFor(r.team) };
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
        // Whoever has nothing to eat gets the next snack from the bag, front to back.
        r.team.forEach((u, targetIndex) => {
          if (!u.held && r.bag[0]) r = stepDojo(r, { type: "give", snack: r.bag[0], targetIndex });
        });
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
