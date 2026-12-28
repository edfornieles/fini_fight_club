import { describe, expect, it } from "vitest";
import {
  FAVE_HP, MEGA_FILL, MEGA_FULL, MEGA_POWER, MEGA_SLIP, newDojoRun, recapItems, resolveDojoBattle, packFor, SNACK_LIST, SNACKS, stepDojo,
  BAG_SIZE, MOST_OF_ONE, PICNIC_HP, STAR_ATK, TOTAL_ROUNDS, yours, type DojoRun, type DojoUnit, type SnackId, type Surprise,
} from "./index";
import { bossFor, CHARGE, REGROW } from "./bosses";

const unit = (overrides: Partial<DojoUnit>): DojoUnit => ({
  tokenId: 1,
  name: "Pip",
  family: "BTC",
  clan: "Soldiers",
  role: "tank",
  atk: 3,
  hp: 8,
  move: "shell_up",
  held: null,
  sparks: 0,
  ...overrides,
});

describe("Cozy Dojo", () => {
  it("keeps your exact 3 Finis through the whole tournament with zero churning", () => {
    const start = newDojoRun(42, [1077, 1083, 1214], { "1077": "Bob" });
    expect(start.team.map((u) => u.tokenId)).toEqual([1077, 1083, 1214]);
    expect(start.team[0].name).toBe("Bob");

    const swapped = stepDojo(start, { type: "swap", from: 0, to: 2 });
    expect(swapped.team.map((u) => u.tokenId)).toEqual([1214, 1083, 1077]);
  });

  it("handles deterministic battles, Lucky Charm (1 HP save), and Counter Pop", () => {
    const a = unit({ name: "Bob", atk: 2, hp: 2, move: "counter_pop", held: "lucky_charm" });
    const b = unit({ name: "Rival", role: "striker", atk: 9, hp: 10, move: "cheer" });
    const r1 = resolveDojoBattle([a], [b], 7);
    const r2 = resolveDojoBattle([a], [b], 7);
    expect(r1).toEqual(r2);
    expect(r1.frames.some((f) => f.hits.some((h) => h.note.includes("Lucky Charm")))).toBe(true);
    expect(r1.frames.some((f) => f.hits.some((h) => h.note.includes("popped back")))).toBe(true);
  });

  it("is always one against one: only the two Finis in front ever act", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { frames } = stepDojo(newDojoRun(seed), { type: "fight" }).battle!;
      frames.slice(1).forEach((f, i) => {
        const lead = { you: frames[i].you.find((u) => u.hp > 0)!.name, them: frames[i].them.find((u) => u.hp > 0)!.name };
        for (const h of f.hits) {
          expect(h.target).toBe(lead[h.targetSide]);
          expect(h.attacker).toBe(lead[h.targetSide === "you" ? "them" : "you"]);
        }
        for (const e of f.entrants ?? []) expect(e.name).toBe(lead[e.side]);
      });
    }
  });

  it("never sends out a rival copy of one of your Finis", () => {
    for (let seed = 1; seed <= 100; seed++) {
      let r = newDojoRun(seed);
      for (let i = 0; i < 2; i++) {
        expect(r.rival.some((x) => r.team.some((y) => y.tokenId === x.tokenId))).toBe(false);
        r = stepDojo(stepDojo(r, { type: "fight" }), { type: "continue" });
      }
    }
  });

  it("hits harder with the right family and softer with the wrong one", () => {
    const hit = (mine: DojoUnit["family"], theirs: DojoUnit["family"]) =>
      resolveDojoBattle([unit({ name: "A", family: mine, move: "tag_back" })], [unit({ name: "B", family: theirs, move: "tag_back" })], 0)
        .frames[1].hits.map((h) => h.damage);
    expect(hit("ETH", "SOL")).toEqual([5, 2]);
    expect(hit("SOL", "ETH")).toEqual([2, 5]);
    expect(hit("ETH", "DOGE")).toEqual([3, 3]);
  });

  /** Attacks it takes to fill the bar when nothing knocks it back. */
  const MEGA_AT = MEGA_FULL / MEGA_FILL;
  it("turns the attack after a full Mega bar into a Mega, then starts again", () => {
    const fight = (mine: Partial<DojoUnit>, theirs: Partial<DojoUnit> = {}) => {
      const both = { atk: 2, hp: 60, move: "tag_back" as const };
      return resolveDojoBattle([unit({ name: "A", ...both, ...mine })], [unit({ name: "B", ...both, ...theirs })], 0)
        .frames.flatMap((f) => f.hits).filter((h) => h.attacker === "A");
    };
    const megas = (hits: { mega?: boolean }[]) => hits.flatMap((h, i) => (h.mega ? [i] : []));
    const plain = fight({});
    expect(megas(plain).slice(0, 2)).toEqual([MEGA_AT, MEGA_AT * 2 + 1]);
    expect(plain[MEGA_AT].damage).toBe(2 * MEGA_POWER);
    // Fizzy Pop fills it before the first attack, and faster filling needs one.
    expect(megas(fight({ held: "fizzy_pop" }))[0]).toBe(0);
    expect(megas(fight({ fill: MEGA_FULL })).slice(0, 2)).toEqual([1, 3]);
    // Lucky Charm survives one.
    expect(fight({ atk: 5 }, { hp: 16, held: "lucky_charm" })[MEGA_AT].damage).toBe(5);
  });

  it("knocks the Mega bar back after a bad blow, for both sides alike, unless it is kept steady", () => {
    const both = { atk: 5, hp: 12, move: "tag_back" as const };
    const bars = (held: SnackId | null) => {
      const { frames } = resolveDojoBattle([unit({ name: "A", ...both, held })], [unit({ name: "B", ...both, held })], 0);
      const swing = frames.find((f) => f.hits.length)!;
      expect(swing.hits.map((h) => !!h.slipped)).toEqual(held ? [false, false] : [true, true].map((_, i) => i === 1));
      return [swing.you[0].sparks, swing.them[0].sparks];
    };
    expect(bars(null)).toEqual([MEGA_FILL - MEGA_SLIP, MEGA_FILL - MEGA_SLIP]);
    expect(bars("chamomile")).toEqual([MEGA_FILL, MEGA_FILL]);
  });

  it("lets a fresh shield block a Mega", () => {
    const a = unit({ name: "A", atk: 2, hp: 60, move: "tag_back" });
    const wall = unit({ name: "Wall", atk: 1, hp: 2 * MEGA_AT, move: "tag_back" });
    const { frames } = resolveDojoBattle([a], [wall, unit({ name: "Fresh", hp: 20, atk: 1, held: "acorn", move: "tag_back" })], 0);
    const mega = frames.flatMap((f) => f.hits).find((h) => h.mega && h.attacker === "A")!;
    expect([mega.target, mega.damage]).toEqual(["Fresh", 0]);
  });

  const give = (over: Partial<DojoUnit>, bag: SnackId[], snack = bag[0]) => {
    const run = newDojoRun(1);
    const before = { ...run, bag, team: [unit(over), ...run.team.slice(1)] };
    return { before, after: stepDojo(before, { type: "give", snack, targetIndex: 0 }) };
  };

  it("hands out only what is in the bag, and puts a swapped snack back", () => {
    const first = give({ family: "ETH" }, ["berry", "berry", "chili"]).after;
    expect([first.team[0].held, first.bag]).toEqual(["berry", ["berry", "chili"]]);
    const swap = give({ family: "ETH", held: "acorn" }, ["chamomile"]).after;
    expect([swap.team[0].held, swap.bag]).toEqual(["chamomile", ["acorn"]]);
    for (const no of [give({ held: "acorn" }, ["acorn"]), give({}, ["berry"], "honey")]) expect(no.after).toBe(no.before);
  });

  it("gives a favourite's extra health once, however often it is swapped in and out", () => {
    let run = give({ family: "DOGE" }, ["berry", "chili"]).after;
    expect(run.team[0].hp).toBe(8 + FAVE_HP);
    for (let i = 0; i < 3; i++) {
      run = stepDojo(run, { type: "give", snack: "chili", targetIndex: 0 });
      expect(run.team[0].hp).toBe(8);
      run = stepDojo(run, { type: "give", snack: "berry", targetIndex: 0 });
      expect(run.team[0].hp).toBe(8 + FAVE_HP);
    }
    // Once eaten, the health stays and the next favourite counts again.
    const eaten = { ...run, team: [{ ...run.team[0], held: null, treated: false }, ...run.team.slice(1)], bag: ["berry" as const] };
    expect(stepDojo(eaten, { type: "give", snack: "berry", targetIndex: 0 }).team[0].hp).toBe(8 + 2 * FAVE_HP);
  });

  it("packs a full bag for any team, with no more than two of a kind", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = { ...newDojoRun(seed), packing: BAG_SIZE };
      for (const size of [BAG_SIZE, 11, 14]) {
        const bag = packFor(run.team, size, ["fizzy_pop"]);
        expect([bag.length, bag[0]]).toEqual([size, "fizzy_pop"]);
        for (const s of SNACK_LIST) expect(bag.filter((x) => x === s.id).length).toBeLessThanOrEqual(MOST_OF_ONE);
      }
      const packed = stepDojo(run, { type: "pack", bag: packFor(run.team) });
      expect([packed.bag.length, packed.packing]).toEqual([BAG_SIZE, undefined]);
      expect(stepDojo(packed, { type: "pack", bag: [] })).toBe(packed);
    }
  });

  it("keeps the same bag from round to round", () => {
    const run = { ...newDojoRun(4), bag: packFor(newDojoRun(4).team) };
    expect(stepDojo(stepDojo(run, { type: "fight" }), { type: "continue" }).bag).toEqual(run.bag);
  });

  it("lets a Fini eat its snack by itself, once, at the right moment", () => {
    const eats = (held: DojoUnit["held"]) => {
      const { frames } = resolveDojoBattle(
        [unit({ name: "A", held, hp: 20, atk: 1, move: "tag_back" })],
        [unit({ name: "B", hp: 60, atk: 3, move: "tag_back" })],
        0,
      );
      const at = frames.flatMap((f, i) => (f.uses?.some((x) => x.item === held) ? [i] : []));
      return { at, before: frames[at[0] - 1].you[0], after: frames[at[0]].you[0] };
    };
    const chili = eats("chili");
    expect([chili.at, chili.after.atk]).toEqual([[1], 1 + SNACKS.chili.eat!.atk!]);
    const tea = eats("chamomile");
    expect([tea.at, tea.after.hp]).toEqual([[1], 20]);
    for (const held of ["berry", "honey"] as const) {
      const { at, before, after } = eats(held);
      const { hp = 0, atk = 0 } = SNACKS[held].eat!;
      expect(at).toHaveLength(1);
      expect(before.hp).toBeGreaterThan(10);
      // B's blow takes 3, or 6 when it is a Mega.
      expect([3, 6]).toContain(before.hp + hp - after.hp);
      expect([after.atk, after.spent]).toEqual([1 + atk, true]);
    }
  });

  it("stacks an Acorn with Shell Up", () => {
    const a = unit({ name: "A", held: "acorn", move: "shell_up", hp: 30 });
    const b = unit({ name: "B", family: "BTC", hp: 30, move: "tag_back" });
    const blocks = resolveDojoBattle([a], [b], 1).frames.flatMap((f) => f.uses ?? []);
    expect(blocks.map((x) => x.item)).toEqual(["shell_up", "acorn"]);
  });

  it("reports what every held item and move did", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = newDojoRun(seed);
      r.team = r.team.map((u, i) => ({ ...u, held: (["acorn", "chamomile", "fizzy_pop"] as const)[i] }));
      const { battle } = stepDojo(r, { type: "fight" });
      for (const { rows } of recapItems(battle!)) {
        expect(rows).toHaveLength(2);
        expect(rows.every((x) => x.text)).toBe(true);
      }
    }
  });

  it("consumes triggered held items after battle and keeps unused ones", () => {
    const r = newDojoRun(1);
    const team = [
      { ...r.team[0], held: "acorn" as const, hp: 18 },
      r.team[1],
      { ...r.team[2], held: "lucky_charm" as const, hp: 18 },
    ];
    const fought = stepDojo({ ...r, team }, { type: "fight" });
    const next = stepDojo(fought, { type: "continue" });
    // Front-line Acorn gets triggered and consumed.
    expect(next.team[0].held).toBeNull();
    // Back-line Lucky Charm never needed to trigger, so it stays equipped if unused.
    const endCharm = fought.battle!.frames[fought.battle!.frames.length - 1].you[2];
    expect(next.team[2].held).toBe(endCharm.spent ? null : "lucky_charm");
    expect(fought.battle!.grade?.letter).toMatch(/^[SABC]$/);
  });

  it("awards a Cup and Room Souvenir for beating the boss and finishes cleanly on 3 losses", () => {
    let r = newDojoRun(9);
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      const f = stepDojo(r, { type: "fight" });
      r = stepDojo({ ...f, battle: { ...f.battle!, outcome: "you" } }, { type: "continue" });
    }
    expect(r.phase).toBe("won");
    expect(r.rewardSouvenir).toBeDefined();

    let lossRun = newDojoRun(11);
    for (let i = 0; i < 3; i++) {
      const f = stepDojo(lossRun, { type: "fight" });
      lossRun = stepDojo({ ...f, battle: { ...f.battle!, outcome: "them" } }, { type: "continue" });
    }
    expect(lossRun.phase).toBe("lost");
    expect(lossRun.hearts).toBe(0);
  });
});

import { battleStats } from "./stats";
describe("battle records", () => {
  it("credits each knockout to the Fini who landed the last hit", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { battle } = stepDojo(newDojoRun(seed), { type: "fight" });
      const s = Object.values(battleStats(battle!));
      const last = battle!.frames[battle!.frames.length - 1];
      const out = last.them.filter((u) => u.hp <= 0).length;
      expect(s.reduce((n, x) => n + x.knockouts, 0)).toBe(out);
      expect(s.filter((x) => x.fainted).length).toBe(last.you.filter((u) => u.hp <= 0).length);
    }
  });
});

describe("bosses' rules", () => {
  const plain = (over: Partial<DojoUnit>): DojoUnit => ({ tokenId: 1, name: "A", family: "BTC", clan: "x", role: "tank", atk: 3, hp: 10, move: "tag_back", held: null, sparks: 0, ...over });
  const trio = (u: Partial<DojoUnit>) => [plain(u), plain({ ...u, tokenId: 11, name: "A2" })];
  const boss = (over: Partial<DojoUnit>) => [plain({ tokenId: 99, name: "Boss", atk: 1, hp: 30, ...over })];

  it("regrow gives health back after every round, never past full", () => {
    const { frames } = resolveDojoBattle(trio({}), boss({ rule: "regrow" }), 0);
    expect(frames[1].them[0].hp).toBe(30 - 3 + REGROW);
    expect(Math.max(...frames.map((f) => f.them[0].hp))).toBe(30);
  });
  it("wave opens with a Mega, and a shield stops it", () => {
    const first = (held: DojoUnit["held"]) => resolveDojoBattle(trio({ held }), boss({ rule: "wave", atk: 4 }), 0).frames.flatMap((f) => f.hits).find((h) => h.attackerId === 99)!;
    expect(first(null)).toMatchObject({ mega: true, damage: 8 });
    expect(first("acorn")).toMatchObject({ mega: true, damage: 0 });
  });
  it("charge adds attack for each knockout", () => {
    const { frames } = resolveDojoBattle(trio({ hp: 2 }), boss({ rule: "charge", atk: 2 }), 0);
    expect(frames.at(-1)!.them[0].atk).toBe(2 + 2 * CHARGE);
  });
  it("every cup's boss brings the rule it is introduced with to the final", () => {
    for (const tier of ["meadow", "sunset", "moonlit"] as const) {
      let run = newDojoRun(7, null, {}, tier);
      while (run.round < TOTAL_ROUNDS) {
        const fought = stepDojo({ ...run, hearts: 3 }, { type: "fight" });
        run = stepDojo(fought, { type: "continue" });
        run = { ...run, offer: undefined };
      }
      expect(run.rival[0].rule).toBe(bossFor(tier).unit.rule);
      expect(bossFor(tier).intro).toBeTruthy();
    }
  });
});

describe("surprises between battles", () => {
  const next = (run: DojoRun) => stepDojo(stepDojo({ ...run, hearts: 3 }, { type: "fight" }), { type: "continue" });
  const start = (seed = 5) => next(newDojoRun(seed));
  const offering = (s: Surprise) => ({ ...start(), offer: [s] });

  it("offers three different kinds, the same ones after a reload, and new ones first next time", () => {
    for (let seed = 1; seed < 30; seed++) {
      const run = start(seed);
      const kinds = run.offer!.map((s) => s.kind);
      expect(new Set(kinds).size).toBe(3);
      expect(start(seed).offer).toEqual(run.offer);
      const second = next({ ...run, offer: undefined }).offer!.map((s) => s.kind);
      expect(new Set([...kinds, ...second]).size).toBeGreaterThanOrEqual(5);
    }
  });
  it("needs to know who it is for, and is gone once the battle begins", () => {
    const run = offering({ kind: "mega" });
    expect(stepDojo(run, { type: "fight" }).offer).toBeUndefined();
    expect(stepDojo(run, { type: "take", index: 0 })).toBe(run);
    expect(stepDojo(run, { type: "take", index: 4, target: 0 })).toBe(run);
  });
  it("fills one Mega bar for the next battle only", () => {
    const ready = stepDojo(offering({ kind: "mega" }), { type: "take", index: 0, target: 0 });
    const fought = stepDojo(ready, { type: "fight" });
    expect(fought.battle!.frames[0].you.map((u) => u.sparks)).toEqual([MEGA_FULL, 0, 0]);
    expect(stepDojo(fought, { type: "continue" }).team[0].charged).toBeUndefined();
  });
  it("gives a snack, a star or a picnic", () => {
    const run = start();
    const take = (s: Surprise, target?: number) => stepDojo({ ...run, offer: [s] }, { type: "take", index: 0, target });
    expect(take({ kind: "snack", snack: "chili" }).bag).toEqual([...run.bag, "chili"]);
    expect(take({ kind: "star" }, 1).team[1].atk).toBe(run.team[1].atk + STAR_ATK);
    expect(take({ kind: "picnic" }).team.map((u) => u.hp)).toEqual(run.team.map((u) => u.hp + PICNIC_HP));
  });
  it("lets a rival stand in, with the snack handed over, while yours still counts as yours", () => {
    const run = start();
    const unit = { ...run.rival[0], held: null, guest: true };
    const team = run.team.map((u, i) => (i === 1 ? { ...u, held: "acorn" as const } : u));
    const joined = stepDojo({ ...run, team, offer: [{ kind: "friend", unit }] }, { type: "take", index: 0, target: 1 });
    expect(joined.team[1]).toMatchObject({ tokenId: unit.tokenId, held: "acorn" });
    expect(yours(joined).map((u) => u.tokenId)).toEqual(run.team.map((u) => u.tokenId));
    expect(next(joined).offer!.some((s) => s.kind === "friend")).toBe(false);
  });
  it("never offers one of yours, or a boss, as a new friend", () => {
    for (let seed = 1; seed < 40; seed++)
      for (const s of start(seed).offer!) if (s.kind === "friend") expect(start(seed).team.some((u) => u.tokenId === s.unit.tokenId)).toBe(false);
  });
});

it("slides one along the line and the others shuffle up", () => {
  const run = newDojoRun(3), ids = run.team.map((u) => u.tokenId);
  expect(stepDojo(run, { type: "move", from: 0, to: 2 }).team.map((u) => u.tokenId)).toEqual([ids[1], ids[2], ids[0]]);
  expect(stepDojo(run, { type: "move", from: 1, to: 1 })).toBe(run);
});
