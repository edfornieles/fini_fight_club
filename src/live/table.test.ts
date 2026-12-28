import { partyKinds } from "../game/party/party";
import { roster } from "../game/run/roster";
import { begin, emptyTable, follow, giveWay, heardOf, isTable, kindOf, moveOn, onward, setOver, settle, shared, type Table } from "./table";

const faces = roster.slice(0, 3).map((f) => f.tokenId);
const at = (t: Partial<Table>): Table => ({ ...emptyTable(faces), ...t });

describe("a set against a friend", () => {
  it("ends when somebody has won three, and a draw counts for nobody", () => {
    let t = at(begin({ to: 3 }, 1));
    for (const winner of ["you", "draw", "them", "you"] as const) {
      expect(setOver(t)).toBe(false);
      t = { ...t, ...settle(t, winner) };
      expect(setOver(t)).toBe(false);
      t = { ...t, ...onward(t) };
    }
    t = { ...t, ...settle(t, "you") };
    expect(t.score).toEqual([3, 1]);
    expect(setOver(t)).toBe(true);
  });
  it("counts a round once, whatever comes in afterwards", () => {
    let t = at(begin({ to: 3 }, 1));
    t = { ...t, ...settle(t, "you") };
    expect(settle(t, "them")).toEqual({});
  });
  it("is over after a single game, even a draw", () => {
    const t = at(begin({ to: 1, kind: "race" }, 4));
    expect(setOver(t)).toBe(false);
    expect(setOver({ ...t, ...settle(t, "draw") })).toBe(true);
  });
  it("brings every game round before one comes back, the same on both phones", () => {
    for (const code of ["abc", "def", "ghi", "jkl"])
      for (const [small, all] of [[false, shared], [true, partyKinds]] as const)
        for (let n = 1; n < 30; n += all.length) {
          const some = all.map((_, i) => kindOf(code, { to: 3, small }, n + i));
          expect([...some].sort()).toEqual([...all].sort());
        }
    expect(kindOf("abc", { to: 1, kind: "race" }, 3)).toBe("race");
  });
});

describe("two phones at one table", () => {
  const host = at({ ...begin({ to: 3 }, 1), score: [1, 0], settled: 1, round: 2 });
  it("lets somebody join a game nobody has begun, with the score the right way round", () => {
    expect(follow(at({}), host)).toMatchObject({ round: 2, settled: 1, set: 1, score: [0, 1], plan: { to: 3 } });
  });
  it("has them wait for the next one if it has begun", () => {
    const begun = at({ ...host, battle: { ready: true, at: 2, luck: 1, order: faces.map((id) => [id, null]) as never } });
    expect(follow(at({}), begun)).toMatchObject({ round: 3, settled: 2 });
  });
  it("does not start another set by itself once one is over", () => {
    const over = at({ ...begin({ to: 1, kind: "battle" }, 1), settled: 1 });
    expect(follow(at({}), over)).toBeNull();
    expect(follow(over, at({}))).toBeNull();
    expect(follow(over, at(begin({ to: 3 }, 2)))).toMatchObject({ round: 2, set: 2, score: [0, 0] });
  });
  it("still says how a game ended once it has gone on to the next", () => {
    const race = { driver: faces[0], ready: true, uses: [], done: 71.2 }, ended = at({ ...begin({ to: 3 }, 1), race, settled: 1 });
    const on = { ...ended, ...moveOn(ended, onward(ended)) };
    expect(on.race).toBeUndefined();
    expect(heardOf(on, 1)?.race).toEqual(race);
    expect(heardOf(on, 2)?.race).toBeUndefined();
    expect(heardOf(on, 3)).toBeUndefined();
    expect(isTable(on)).toBe(true);
    expect(isTable({ ...on, was: { round: 1, race: { driver: -1 } } })).toBe(false);
  });
  it("agrees when both choose in the same moment", () => {
    const a = at(begin({ to: 3 }, 1)), b = at(begin({ to: 1, kind: "race" }, 1));
    expect(giveWay(a, b, true)).toBeNull();
    expect(giveWay(b, a, false)).toMatchObject({ plan: { to: 3 }, round: 1 });
    expect(giveWay(b, b, false)).toBeNull();
  });
  it("looks at what arrives before using it", () => {
    expect(isTable(host)).toBe(true);
    for (const bad of [null, 4, {}, { ...host, faces: [1, 2] }, { ...host, score: [1] }, { ...host, round: -1 }, { ...host, plan: { to: 99 } }, { ...host, plan: { to: 1, kind: "chess" } }, { ...host, battle: { ready: 1 } }, { ...host, race: { driver: -4 } }])
      expect(isTable(bad)).toBe(false);
  });
});
