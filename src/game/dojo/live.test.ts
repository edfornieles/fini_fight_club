import { roster } from "../run/roster";
import { freshBattle, isLivePlay, liveBattle, liveDeal, liveNext, mayShow, mirrored, seedFrom, type Bout, type LivePlay, type LiveRow } from "./live";
import { turningPoint } from "./turning";

const rows = (n: number, bag: LiveRow[1][]): LiveRow[] => [0, 1, 2].map((i) => [roster[(n + i * 7) % roster.length].tokenId, bag[(i + n) % 3]]);

describe("a live battle", () => {
  it("is the same battle on both phones, moves and snacks and twins included", () => {
    const ends = { you: 0, them: 0, draw: 0 };
    for (let n = 1; n < 400; n++) {
      const { bag } = liveDeal("abc", n), seed = seedFrom(n * 7919, n);
      const a = rows(n, bag), b = rows(n + (n % 5), bag);
      const move = { kind: n % 2 ? "block" : "strike", after: n % 5 } as const, theirMove = { kind: n % 3 ? "strike" : "block", after: n % 4 } as const;
      const one: Bout = { first: true, mine: a, theirs: b, seed, move, theirMove };
      const here = liveBattle(one), there = liveBattle({ ...one, first: false, mine: b, theirs: a, move: theirMove, theirMove: move });
      expect(mirrored(there).frames).toEqual(here.frames);
      expect(there.outcome).toBe(here.outcome === "draw" ? "draw" : here.outcome === "you" ? "them" : "you");
      expect(turningPoint(here)?.at).toBe(turningPoint(there)?.at);
      ends[here.outcome]++;
    }
    // Neither the one who came first nor the other has it easier.
    expect(Math.abs(ends.you - ends.them)).toBeLessThan(50);
  });
  it("lets both make a big move, and a move never changes what was already seen", () => {
    for (let n = 1; n < 120; n++) {
      const bout: Bout = { first: !!(n % 2), mine: rows(n, [null]), theirs: rows(n + 3, [null]), seed: n };
      const plain = liveBattle(bout), after = n % 4;
      const next = liveBattle({ ...bout, theirMove: { kind: "block", after }, move: { kind: "strike", after } });
      expect(next.frames.slice(0, after + 1)).toEqual(plain.frames.slice(0, after + 1));
      const blow = next.frames.flatMap((f) => f.hits).find((h) => h.big);
      // Everything against a block: it stops at the block.
      if (blow) expect([blow.big, blow.targetSide, blow.damage]).toEqual(["block", "them", 0]);
    }
  });
  it("deals both the same three different snacks and the same world", () => {
    for (let game = 1; game < 40; game++) {
      expect(liveDeal("room", game)).toEqual(liveDeal("room", game));
      expect(new Set(liveDeal("room", game).bag).size).toBe(3);
    }
    expect(new Set([1, 2, 3].map((g) => liveDeal("room", g).tier)).size).toBe(3);
  });
  it("looks at what arrives before using it", () => {
    const [a, b, c] = roster.map((f) => f.tokenId), ok = { ready: false, at: 0 };
    expect(isLivePlay(ok)).toBe(true);
    expect(isLivePlay({ ...ok, ready: true, luck: 4, order: [[a, null], [b, "berry"], [c, null]] })).toBe(true);
    for (const bad of [null, 3, {}, { ...ok, order: [[a, null], [a, null], [b, null]], luck: 1 }, { ...ok, order: [[a, null], [b, null], [-1, null]], luck: 1 }, { ...ok, order: [[a, "cake"], [b, null], [c, null]], luck: 1 }, { ...ok, order: [[a, null]], luck: 1 }, { ...ok, move: { kind: "win", after: 1 } }])
      expect(isLivePlay(bad)).toBe(false);
  });
});

describe("two phones in step", () => {
  /** Both sides run the same rules on what the other last said. */
  function pair() {
    const side = (faces: number[], first: boolean) => ({ first, bout: null as Bout | null, here: true, order: faces.map((id) => [id, null]) as LiveRow[], mine: freshBattle() as LivePlay, theirs: undefined as LivePlay | undefined });
    const a = side(roster.slice(0, 3).map((f) => f.tokenId), true), b = side(roster.slice(3, 6).map((f) => f.tokenId), false);
    const tick = () => {
      for (let i = 0; i < 12; i++)
        for (const [me, other] of [[a, b], [b, a]]) {
          me.theirs = structuredClone(other.mine);
          const next = liveNext(me, me.order, () => 1234 + i);
          if (next.bout) me.bout = next.bout;
          if (next.say) me.mine = { ...me.mine, ...next.say };
        }
    };
    return { a, b, tick };
  }
  it("keeps the order secret until both are ready, then starts the same battle", () => {
    const { a, b, tick } = pair();
    tick();
    a.mine.ready = true;
    tick();
    expect(a.mine.order).toBeUndefined();
    expect(a.bout).toBeNull();
    b.mine.ready = true;
    tick();
    expect(mirrored(liveBattle(b.bout!)).frames).toEqual(liveBattle(a.bout!).frames);
  });
  it("waits for the slower one, and takes in a move before showing what it changes", () => {
    const { a, b, tick } = pair();
    a.mine.ready = b.mine.ready = true;
    tick();
    a.mine.at = 1;
    tick();
    expect(mayShow(1, a)).toBe(false);
    b.mine.move = { kind: "block", after: 0 };
    b.mine.at = 1;
    tick();
    expect(mayShow(1, a)).toBe(true);
    expect(a.bout!.theirMove).toEqual({ kind: "block", after: 0 });
  });
  it("carries on alone when the other has gone", () => {
    const { a, b, tick } = pair();
    a.mine.ready = b.mine.ready = true;
    tick();
    a.here = false;
    tick();
    a.mine.at = 1;
    expect(mayShow(1, a)).toBe(true);
    // The other hears of it and does the same, so neither changes a battle the other has already seen.
    expect(b.mine.alone).toBe(true);
  });
});
