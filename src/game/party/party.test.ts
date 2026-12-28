import { roster } from "../run/roster";
import { rate, statsOf } from "../../world/cards";
import { rarityForFini } from "../../lib/packRarity";
import { berryScore, stageOf } from "./berries";
import { chestnutScore, fuses, toss } from "./chestnut";
import { creep, naps, newCreeper, sleeper, TIME } from "./statues";
import { freshParty, isPartyPlay, PARTY, partyKinds, Player, type PartyKind, type PartyPlay, type Thumb } from "./party";

const idle: Thumb = { hold: false, tap: false };
const by = (kind: PartyKind) => [...roster].sort((a, b) => rate(statsOf(a, rarityForFini(a).id), PARTY[kind].asks) - rate(statsOf(b, rarityForFini(b).id), PARTY[kind].asks)).map((f) => f.tokenId);

/** Two phones, each with its own side, whose words take `late` seconds to arrive. */
function game(kind: PartyKind, n: number, ids: number[], late = 0.1, thumbs: (Thumb | null)[] = [null, null]) {
  let roll = n * 7919;
  const rnd = () => ((roll = (roll * 16807) % 2147483647) / 2147483647);
  const p = ids.map((who, i) => new Player(kind, "room", n, i === 0, { ...freshParty(who), ready: true, auto: !thumbs[i] }, rnd));
  const post: { at: number; to: number; play: PartyPlay }[] = [], heard: (PartyPlay | undefined)[] = [undefined, undefined];
  let t = 0;
  for (const i of [0, 1]) post.push({ at: late, to: 1 - i, play: p[i].mine });
  for (; t < 240 && p.some((x) => !x.winner); t += 1 / 30) {
    for (const m of post.splice(0).filter((m) => m.at > t || void (heard[m.to] = m.play))) post.push(m);
    p.forEach((x, i) => x.tick(t, heard[i], true, thumbs[i] ?? idle) && post.push({ at: t + late, to: 1 - i, play: structuredClone(x.mine) }));
  }
  expect(isPartyPlay(p[0].mine) && isPartyPlay(p[1].mine)).toBe(true);
  return { p, t };
}

describe.each(partyKinds)("%s", (kind) => {
  it("ends with both phones agreeing, in about a minute, on a slow line too", () => {
    let long = 0, sum = 0;
    for (let n = 1; n <= 60; n++) {
      const { p, t } = game(kind, n, [roster[n % 30].tokenId, roster[(n * 7 + 1) % 30].tokenId], n % 2 ? 0.05 : 0.6);
      expect(p[0].winner).toBeTruthy();
      expect(p[1].winner).toBe(p[0].winner === "draw" ? "draw" : p[0].winner === "you" ? "them" : "you");
      expect(p[1].score).toEqual([...p[0].score].reverse());
      long = Math.max(long, t);
      sum += t;
    }
    expect(sum / 60).toBeLessThan(75);
    expect(long).toBeLessThan(120);
  });
  it("goes to the better suited Finiboo more often, but not always", () => {
    const order = by(kind), good = order.at(-1)!, bad = order[0];
    let won = 0;
    for (let n = 1; n <= 300; n++) {
      const { winner } = game(kind, n, n % 2 ? [good, bad] : [bad, good]).p[n % 2 ? 0 : 1];
      won += winner === "you" ? 1 : winner === "draw" ? 0.5 : 0;
    }
    expect(won / 300).toBeGreaterThan(0.55);
    expect(won / 300).toBeLessThan(0.85);
  });
  it("still ends when somebody never touches the screen", () => {
    expect(game(kind, 5, [roster[1].tokenId, roster[2].tokenId], 0.1, [idle, null]).p.every((x) => x.winner)).toBe(true);
    expect(game(kind, 6, [roster[1].tokenId, roster[2].tokenId], 0.1, [idle, idle]).p.every((x) => x.winner)).toBe(true);
  });
  it("does not hang when the friend has gone", () => {
    const p = new Player(kind, "room", 1, true, { ...freshParty(roster[0].tokenId), ready: true });
    for (let t = 0; t < 5; t += 0.1) p.tick(t, { ...freshParty(roster[1].tokenId), ready: true }, t < 4, idle);
    expect(p.winner).toBe("draw");
  });
});

describe("the rules", () => {
  it("statues: sends you back if you move while he looks, and only then", () => {
    const all = naps(3), nap = all.find((n) => n.sleep > n.wake)!;
    let c = newCreeper();
    for (let t = 0; t < nap.wake - 0.05; t += 1 / 60) c = creep(c, all, t, 1 / 60, true);
    expect([c.caught, c.far > 5]).toEqual([0, true]);
    const far = c.far;
    for (let t = nap.wake; t < nap.sleep; t += 1 / 60) c = creep(c, all, t, 1 / 60, true);
    expect(c.caught).toBeGreaterThan(0);
    expect(c.far).toBeLessThan(far);
    expect(sleeper(all, nap.stir + 0.1)).toBe("stirring");
    // Letting go as he stirs is always soon enough.
    let still = newCreeper();
    for (let t = 0; t < TIME; t += 1 / 60) still = creep(still, all, t, 1 / 60, sleeper(all, t) === "asleep");
    expect(still.caught).toBe(0);
  });
  it("chestnut: whoever it pops on loses what they gathered from it", () => {
    const [f] = fuses(9), mine = [1, f - 3], theirs = [2];
    expect(toss(f, 0, true, mine.slice(0, 1), theirs)).toMatchObject({ mine: true, spent: 3, popped: false });
    expect(toss(f, 0, true, mine, theirs)).toMatchObject({ mine: true, popped: true });
    expect(chestnutScore([f], true, [mine], [theirs])).toEqual([0, 20]);
    expect(chestnutScore([f], false, [theirs], [mine])).toEqual([20, 0]);
  });
  it("berries: a point for each sour one they pick, and nothing is told before both have picked", () => {
    expect(stageOf({ wave: 1 }, {})).toBe("hide");
    expect(stageOf({ wave: 1, pick: 0, sour: 2 }, { wave: 0 })).toBe("pick");
    const a = { wave: 1, pick: 0, sour: 2 }, b = { wave: 0, pick: 2, sour: 1 };
    expect(berryScore([a, a, a], [b, b, b])).toMatchObject({ score: [3, 0], over: true });
    expect(berryScore([a, a], [b, b])).toMatchObject({ score: [2, 0], over: false });
  });
  it("looks at what arrives before using it", () => {
    const ok = freshParty(roster[0].tokenId);
    expect(isPartyPlay(ok)).toBe(true);
    for (const bad of [null, {}, { ...ok, who: 5e9 }, { ...ok, holds: [[-1]] }, { ...ok, holds: "x" }, { ...ok, rounds: [{ wave: 7 }] }, { ...ok, creep: { t: 1, far: 400, caught: 0 } }]) expect(isPartyPlay(bad)).toBe(false);
  });
});
