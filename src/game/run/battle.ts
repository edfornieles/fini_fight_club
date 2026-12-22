import { roleDamageMultiplier } from "../familyRoles";
import { createRng } from "../rng";
import { skill, type Fini } from "./roster";

function fighters(team: Fini[], side: string) {
  return team.map((f, i) => ({
    ...f,
    side,
    shieldSource: f.shield ? "Acorn" : "",
    atk: f.atk + f.boost,
    max: f.hp,
    i,
    pet: false,
    damage: 0,
  }));
}
type Fighter = ReturnType<typeof fighters>[number];
const alive = (f: Fighter) => f.hp > 0;
const applyBuff = (f: Fighter | undefined, a: number, h: number) => {
  if (f && alive(f)) {
    f.atk += a;
    f.hp += h;
    f.max += h;
  }
};

const passive = (f: Fighter) => (f.pet ? "" : skill(f));
export type Hit = {
  attackerRole: string;
  targetRole: string;
  attacker: string;
  target: string;
  attack: number;
  multiplier: number;
  damage: number;
  blockedBy: string;
  before: number;
  after: number;
};
export type Frame = { hits?: Hit[]; you: Fighter[]; them: Fighter[]; front: number[]; notes: string[] };

export function resolveBattle(team: Fini[], ghost: Fini[], seed: number, guardedIndex = -1) {
  const rng = createRng(seed);
  const sides = [fighters(team, "Your"), fighters(ghost, "Rival")];
  if (sides[0][guardedIndex]) sides[0][guardedIndex].shieldSource = "Guard";
  let hits: Hit[] = [];
  const who = (f: Fighter) => f.side + " " + f.name;
  function buff(source: Fighter, f: Fighter | undefined, a: number, h: number) {
    if (!f || !alive(f)) return;
    applyBuff(f, a, h);
    const gain = [a && "+" + a + " attack", h && "+" + h + " HP"].filter(Boolean).join(" and ");
    notes.push(
      source === f
        ? who(f) + " gained " + gain
        : who(source) + " gave " + f.side.toLowerCase() + " " + f.name + " " + gain,
    );
  }
  function protect(source: Fighter, f?: Fighter) {
    if (!f || f.shield) return;
    f.shield = true;
    f.shieldSource = source.name;
    notes.push(who(source) + " shielded " + (source === f ? "itself" : f.name));
  }
  const frames: Frame[] = [];
  let notes: string[] = [];
  function snapshot(front: number[] = []) {
    const [you, them] = sides.map((line) => line.map((f) => ({ ...f })));
    frames.push({ you, them, front, notes, hits });
    hits = [];
    notes = [];
  }
  // Queue reactions until both attacks have landed. A hurt trigger needs
  // a survivor. Faints resolve once per slot, including chained splash hits.
  const queue: (() => void)[] = [];
  function strike(s: number, from: Fighter, target: Fighter | undefined, n: number, multiplier?: number) {
    if (!target || !alive(target)) return;
    const before = target.hp;
    const blockedBy = target.shield ? target.shieldSource || "Shield" : "";
    const dealt = blockedBy ? 0 : Math.min(n, before);
    target.hp -= dealt;
    from.damage += dealt;
    if (multiplier !== undefined) {
      hits.push({
        attackerRole: from.pet ? "summon" : from.role,
        targetRole: target.pet ? "summon" : target.role,
        attacker: from.name,
        target: target.name,
        attack: from.atk,
        multiplier,
        damage: dealt,
        blockedBy,
        before,
        after: target.hp,
      });
    } else {
      notes.push(
        blockedBy
          ? who(target) + " blocked " + from.name + " with " + blockedBy
          : who(from) + " hit " + target.name + " for " + dealt + " HP",
      );
    }
    if (blockedBy) {
      target.shield = false;
      return;
    }
    const friends = sides[1 - s],
      rivals = sides[s];
    const behind = () => friends.slice(target.i + 1).find(alive);
    if (alive(target)) {
      queue.push(() => {
        if (!alive(target)) return;
        switch (passive(target)) {
          case "ETH-tank":
            strike(1 - s, target, rng.pick(rivals.filter(alive)), 1);
            break;
          case "UNI-striker":
            buff(target, target, 2, 0);
            break;
          case "AVAX-tank":
            buff(target, behind(), 1, 1);
            break;
        }
      });
      return;
    }
    queue.push(() => {
      const next = behind();
      for (const f of friends.filter(alive)) {
        if (passive(f) === "DOGE-tank") buff(f, f, 2, 2);
        if (passive(f) === "XTZ-tank" && f === next) buff(f, f, 0, 3);
      }
      switch (passive(target)) {
        case "BTC-striker":
          buff(target, friends.find(alive), 2, 0);
          break;
        case "DOGE-healer":
          if (target.owned) friends.filter(alive).forEach((x) => buff(target, x, 0, 1));
          break;
        case "BNB-healer":
          if (next && next.hp < next.max) {
            notes.push(who(target) + " healed " + next.name + " for " + (next.max - next.hp) + " HP");
            next.hp = next.max;
          }
          break;
        case "LINK-striker":
          for (const r of rivals) strike(1 - s, target, r, 2);
          break;
        case "AVAX-healer":
          buff(target, next, 0, 3);
          break;
        case "MATIC-tank":
          protect(target, next);
          break;
      }
      // Summons inherit the slot, so even a full team fits in the arena.
      const star = passive(target) === "ETH-healer";
      if (star || target.honey) {
        const name = star ? "Star" : "Bee";
        notes.push(who(target) + (star ? " called a Star" : " used Honey to call a Bee"));
        friends[target.i] = {
          ...target,
          name,
          pet: true,
          honey: star && target.honey,
          atk: 1,
          hp: 1,
          max: 1,
          shield: false,
        };
      }
    });
  }
  function react() {
    while (queue.length) queue.shift()!();
  }
  snapshot();
  // Apply defensive starts on both teams before any opening damage.
  sides.forEach((line) =>
    line.forEach((f) => {
      const others = line.filter((x) => x !== f);
      switch (passive(f)) {
        case "BTC-tank":
          protect(f, line[f.i + 1]);
          break;
        case "BNB-tank":
          protect(f, rng.pick(others));
          break;
        case "SOL-tank":
          buff(f, f, 0, 3);
          break;
        case "SOL-healer":
          buff(f, others[0], 0, 3);
          break;
        case "DOGE-striker":
          if (f.owned && others.length) buff(f, rng.pick(others), 1, 0);
          break;
        case "LINK-tank":
          protect(f, f);
          break;
        case "LINK-healer":
          others.forEach((x) => buff(f, x, 2, 2));
          break;
        case "MATIC-striker":
          buff(f, f, others.length * 2, 0);
          break;
        case "XTZ-healer":
          others.forEach((x) => buff(f, x, 0, 2));
          break;
      }
    }),
  );
  sides.forEach((line, s) =>
    line.forEach((f) => {
      const rivals = sides[1 - s];
      if (passive(f) === "ETH-striker") strike(s, f, rivals.at(-1), 2);
      if (passive(f) === "AVAX-striker") strike(s, f, rivals[0], 3);
    }),
  );
  react();
  snapshot();
  for (let round = 0; round < 200; round++) {
    const a = sides[0].find(alive),
      b = sides[1].find(alive);
    if (!a || !b) break;
    [a, b].forEach((f, s) => {
      switch (passive(f)) {
        case "BNB-striker":
          buff(f, f, sides[s].filter((x) => alive(x) && !x.pet && x.family === "BNB").length, 0);
          break;
        case "SOL-striker":
          strike(s, f, sides[1 - s].filter(alive).at(-1), 1);
          break;
        case "XTZ-striker":
          buff(f, f, 3, 0);
          break;
      }
    });
    if (alive(a) && alive(b)) {
      const trade = (side: number, x: Fighter, y: Fighter) => {
        const multiplier = x.pet || y.pet ? 1 : roleDamageMultiplier(x.role, y.role);
        strike(side, x, y, Math.round(x.atk * multiplier), multiplier);
      };
      trade(0, a, b);
      trade(1, b, a);
    }
    react();
    snapshot([a.i, b.i]);
  }
  const [you, them] = sides.map((line) => line.reduce((sum, f) => sum + f.hp, 0));
  const mvp = sides[0].reduce((best, f) => (f.damage > best.damage ? f : best));
  let best = 1;
  for (let i = 1; i < frames.length; i++) {
    const delta = (j: number) => frames[j].you[mvp.i].damage - frames[j - 1].you[mvp.i].damage;
    if (delta(i) > delta(best)) best = i;
  }
  const outcome: "you" | "them" | "draw" = you && !them ? "you" : them && !you ? "them" : "draw";
  return {
    frames,
    outcome,
    remaining: them,
    mvpIndex: mvp.i,
    mvp: team[mvp.i].name,
    damage: mvp.damage,
    best,
  };
}
