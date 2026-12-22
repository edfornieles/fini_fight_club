import { describe, expect, it } from "vitest";
import { ACTIVE_SLOTS, RESERVE_SLOT, newRun, level, roster, tierAt, step, treats, skill, type Fini, type Run } from "./index";
import { resolveBattle } from "./battle";
import { roleForClan } from "../familyRoles";

function unit(name: string, changes: Partial<Fini> = {}): Fini {
  const f = roster.find((x) => x.name === name)!;
  return { ...f, ...changes };
}
function buy(r: Run, item: Fini | (typeof treats)[number], to = 0) {
  return step({ ...r, shop: [{ item, frozen: false }, ...r.shop.slice(1)] }, { type: "buy", i: 0, to });
}
function result(r: Run, outcome: "you" | "them" | "draw") {
  const battle = step(r, { type: "fight" });
  return step({ ...battle, battle: { ...battle.battle!, outcome } }, { type: "continue" });
}
describe("run", () => {
  it("covers all clan roles for each family", () => {
    expect(new Set(roster.map(skill)).size).toBe(30);
    for (const f of roster) expect(f.role).toBe(roleForClan(f.clan));
  });
  it("starts with protected friends and a playable seeded shop", () => {
    const r = newRun(3);
    expect(r).toEqual(newRun(3));
    expect(r.slots.map((x) => x?.role)).toEqual([
      "tank",
      "striker",
      "healer",
      undefined,
    ]);
    expect(r.slots).toHaveLength(ACTIVE_SLOTS + 1);
    expect(r.shop).toHaveLength(4);
    expect(step(r, { type: "sell", i: 0 })).toBe(r);
    const benched = step(r, { type: "swap", i: 2, to: RESERVE_SLOT });
    expect(benched.slots[RESERVE_SLOT]).toEqual(r.slots[2]);
    expect(step(benched, { type: "fight" }).battle!.frames[0].you).toHaveLength(2);
    expect(step(benched, { type: "sell", i: RESERVE_SLOT })).toBe(benched);
  });
  it("keeps frozen wild and treat slots through refresh and expansion", () => {
    let r = newRun(12);
    for (let turn = 1; turn <= 12; turn++) {
      const count = turn >= 9 ? 5 : turn >= 5 ? 4 : 3;
      expect(r.shop).toHaveLength(count + (turn >= 3 ? 2 : 1));
      expect(r.shop.every((o) => o!.item.tier <= tierAt(turn))).toBe(true);
      expect(r.preview?.tier).toEqual(turn >= 11 ? undefined : tierAt(turn) + 1);
      if (turn === 1) {
        r = step(step(r, { type: "freeze", i: 0 }), { type: "freeze", i: 3 });
      }
      const old = r;
      r = step(r, { type: "refresh" });
      expect(r.gold).toBe(9);
      expect(r.shop[0]).toEqual(old.shop[0]);
      expect(r.shop[count]).toEqual(old.shop[count]);
      r = result(r, "draw");
      expect(r.shop[0]).toEqual(old.shop[0]);
      expect(r.shop[count + Number(turn === 4 || turn === 8)]).toEqual(old.shop[count]);
      expect(r.lives).toBe(5);
    }
  });
  it("rejects overspending and locked phase edits without mutating inputs", () => {
    const r = newRun(1),
      copy = structuredClone(r);
    const broke = { ...r, gold: 0 };
    expect(step(broke, { type: "buy", i: 0, to: RESERVE_SLOT })).toBe(broke);
    expect(step(broke, { type: "refresh" })).toBe(broke);
    const b = step(r, { type: "fight" });
    expect(step(b, { type: "fight" })).toBe(b);
    expect(step(b, { type: "refresh" })).toBe(b);
    expect(r).toEqual(copy);
  });
  it("merges on a full trio board and keeps free picks through rolls", () => {
    let r = newRun(5);
    const f = r.slots[0]!;
    const wild = { ...f, owned: false };
    r = { ...r, gold: 15, slots: [...r.slots.slice(0, 3), wild] };
    expect(step(r, { type: "merge", i: 0, to: RESERVE_SLOT })).toBe(r);
    for (let n = 1; n <= 5; n++) {
      r = buy(r, wild);
      expect(r.slots[0]).toMatchObject({ owned: true, merges: n, atk: f.atk + n, hp: f.hp + n });
      expect(level(r.slots[0]!)).toBe(n === 5 ? 3 : n >= 2 ? 2 : 1);
    }
    expect(r.gold).toBe(0);
    expect(r.shop.filter((o) => o?.free).map((o) => o!.item.tier)).toEqual([2, 2]);
    r = step(r, { type: "sell", i: RESERVE_SLOT });
    r = step(r, { type: "refresh" });
    r = step(r, { type: "buy", i: 4, to: RESERVE_SLOT });
    expect(r.slots[RESERVE_SLOT]?.tier).toBe(2);
    expect(r.gold).toBe(0);
    expect(step(r, { type: "merge", i: 4, to: 0 })).toBe(r);
  });
  it("merges from reserve and sells at the earned level", () => {
    let r = newRun(4);
    r = step(r, { type: "swap", i: 2, to: RESERVE_SLOT });
    r = buy(r, unit("Pip", { merges: 1 }), 2);
    r = step(r, { type: "swap", i: 2, to: 0 });
    r = step(r, { type: "swap", i: RESERVE_SLOT, to: 2 });
    const withWild = { ...r, slots: [...r.slots.slice(0, 3), unit("Pip")] };
    const merged = step(withWild, { type: "merge", i: RESERVE_SLOT, to: 0 });
    expect(merged.slots[RESERVE_SLOT]).toBeNull();
    expect(step(merged, { type: "sell", i: 0 }).gold).toBe(merged.gold + 2);
  });
  it("handles all treats and resets temporary attack after combat", () => {
    let r = { ...newRun(18), gold: 15 };
    const f = r.slots[0]!;
    for (const t of treats) r = buy(r, t);
    expect(r.slots[0]).toMatchObject({ hp: f.hp + 3, atk: f.atk + 1, honey: true, shield: true, boost: 3 });
    const battle = step(r, { type: "fight" });
    expect(battle.battle!.frames[0].you[0].atk).toBe(f.atk + 5);
    expect(battle.slots[0]?.boost).toBe(0);
  });
  it("rewards consecutive losses and closes both terminal paths", () => {
    let r = newRun(7);
    for (const gold of [11, 12, 13, 13]) {
      r = result(r, "them");
      expect(r.gold).toBe(gold);
    }
    expect(result(r, "you").gold).toBe(10);
    expect(result(r, "them")).toMatchObject({ phase: "lost", lives: 0 });
    expect(result({ ...r, lives: 4 }, "them").lives).toBe(2);
    const won = result({ ...r, trophies: 9 }, "you");
    expect(won).toMatchObject({ phase: "won", trophies: 10 });
    expect(step(won, { type: "fight" })).toBe(won);
  });
  it("triggers buy, sell and end of turn abilities", () => {
    const r = newRun(1);
    const sum = (r: Run) => r.slots.slice(0, 3).reduce((n, x) => n + x!.atk, 0);
    expect(sum(buy(r, unit("Wags"), RESERVE_SLOT))).toBe(sum(r) + 1);
    const sold = step(buy(r, unit("Scout"), RESERVE_SLOT), { type: "sell", i: RESERVE_SLOT });
    expect(sold.slots[0]!.hp).toBe(r.slots[0]!.hp + 1);
    r.slots[0] = unit("Prism");
    r.slots[1] = unit("Minty");
    r.slots[2] = unit("Doodle");
    expect(step(r, { type: "fight" }).slots[0]!.hp).toBe(r.slots[0]!.hp + 3);
  });
});
describe("clashes", () => {
  it("trades lethal blows simultaneously and promotes the next friend", () => {
    const a = unit("Wags", { hp: 1 });
    expect(resolveBattle([a], [a], 4).outcome).toBe("draw");
    const b = resolveBattle([a, unit("Fern")], [a], 4);
    expect(b.outcome).toBe("you");
    expect(b.frames.at(-1)!.you[1].hp).toBe(unit("Fern").hp + 3);
  });
  it("replays seeded hurt reactions and ignores market data", () => {
    const team = [unit("Comet"), unit("Ember")],
      ghost = [unit("Twix", { hp: 12 }), unit("Nova")];
    const a = resolveBattle(team, ghost, 22);
    expect(a).toEqual(resolveBattle(team, ghost, 22));
    expect(a.frames[2].them[0].atk).toBeGreaterThan(ghost[0].atk);
    expect(a.damage).toBeGreaterThan(0);
  });
  it("shields once, then resolves chained summons in the same slot", () => {
    const a = unit("Orbit", { hp: 1, shield: true, honey: true });
    const b = resolveBattle([a], [unit("Pip", { hp: 50 })], 22);
    expect(b.frames.slice(2).map((f) => f.you[0].name)).toEqual(["Orbit", "Star", "Bee", "Bee"]);
    expect(b.outcome).toBe("them");
  });
  it("finishes real runs using only valid actions", () => {
    for (let seed = 1; seed < 21; seed++) {
      let r = newRun(seed);
      for (let n = 0; n < 24 && r.phase === "shop"; n++)
        r = step(step(r, { type: "fight" }), { type: "continue" });
      expect(r.phase).toBe("lost");
    }
  });
});

describe("chosen starters", () => {
  it("starts with the player's three at tier 1 stats and keeps them next run", () => {
    const mine = [1565, 1071, 1029];
    const r = newRun(9, undefined, mine);
    const owned = r.slots.slice(0, 3).map((f) => f!);
    expect(owned.map((f) => f.tokenId).sort()).toEqual([...mine].sort());
    expect(owned.every((f) => f.owned && f.tier === 1 && f.atk <= 4 && f.hp <= 6)).toBe(true);
    expect(newRun(77, r).slots).toEqual(r.slots);
  });
});

describe("planning and progression", () => {
  it("locks rivals before shopping and applies one plan to the battle only", () => {
    const r = newRun(101);
    const refreshed = step(r, { type: "refresh" });
    expect(refreshed.ghost).toEqual(r.ghost);
    const fight = (plan: Run["plan"]) => step(step(refreshed, { type: "plan", plan }), { type: "fight" });
    const guard = fight("guard"),
      rally = fight("rally"),
      flank = fight("flank");
    expect(guard.battle!.frames[0].you[0].shield).toBe(true);
    expect(guard.slots[0]?.shield).toBe(false);
    expect(rally.battle!.frames[0].you[0].atk).toBe(guard.battle!.frames[0].you[0].atk + 1);
    expect(flank.battle!.frames[0].them.map((x) => x.name)).toEqual(r.ghost.map((x) => x.name).reverse());
  });
  it("lets a counter pick change the same clash", () => {
    const tank = unit("Pip", { hp: 5, atk: 4 });
    const striker = unit("Wags", { hp: 5, atk: 4 });
    const healer = unit("Scout", { hp: 5, atk: 4 });
    expect(resolveBattle([tank], [striker], 8).outcome).toBe("you");
    expect(resolveBattle([healer], [striker], 8).outcome).toBe("them");
  });
  it("keeps starter XP including bench and MVP across runs with no permanent stat boosts", () => {
    const initial = newRun(14);
    const bench = step(initial, { type: "swap", i: 2, to: RESERVE_SLOT });
    const r = step(buy(bench, treats[0]), { type: "fight" });
    expect(r.xp[initial.slots[2]!.tokenId]).toBe(20);
    expect(Object.values(r.xp).sort()).toEqual([20, 20, 30]);
    const replay = step(r, { type: "fight" });
    expect(replay.xp).toEqual(r.xp);
    const again = newRun(389, r);
    expect(again.slots).toEqual(initial.slots);
    expect(again.xp).toEqual(r.xp);
    expect(again.trophies).toBe(0);
  });
});

describe("readable battle snapshots", () => {
  it("explains the role bonus, capped damage and the exact shield that blocked a hit", () => {
    const frame = resolveBattle([unit("Pip", { shield: true, atk: 4 })], [unit("Wags", { hp: 2 })], 12, 0)
      .frames[2];
    expect(frame.hits).toMatchObject([
      {
        attacker: "Pip",
        attackerRole: "tank",
        targetRole: "striker",
        multiplier: 1.3,
        attack: 4,
        before: 2,
        after: 0,
        damage: 2,
      },
      { attacker: "Wags", multiplier: 0.7, blockedBy: "Guard", damage: 0 },
    ]);
  });
  it("activates owned Wags start buff and owned Scout faint buff", () => {
    const wagsBattle = resolveBattle([unit("Wags", { owned: true }), unit("Pip")], [unit("Toast", { hp: 20 })], 5);
    expect(wagsBattle.frames[1].you[1].atk).toBe(unit("Pip").atk + 1);

    const scoutBattle = resolveBattle([unit("Scout", { owned: true, hp: 1 }), unit("Pip")], [unit("Wags", { atk: 10 })], 5);
    expect(scoutBattle.frames[2].you[1].hp).toBe(unit("Pip").hp + 1);
  });
  it("keeps a faint and its honey summon distinct in the recap", () => {
    const frame = resolveBattle([unit("Scout", { hp: 1, honey: true })], [unit("Wags")], 4).frames[2];
    expect(frame.hits?.[1]).toMatchObject({ target: "Scout", before: 1, after: 0 });
    expect(frame.notes.join(" ")).toContain("Honey");
    expect(frame.you[0]).toMatchObject({ name: "Bee", hp: 1 });
  });
});
