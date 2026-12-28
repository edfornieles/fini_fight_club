/**
 * Every snack and move, who loves what, and what giving a snack does.
 *
 * The rules in one breath: you pack a bag of snacks before the cup and hand them
 * out between battles. Each Fini carries one and uses it by itself at the right
 * moment. A snack that wasn't needed is kept for next round.
 */
import type {
  DojoBattleResult,
  DojoUnit,
  ItemUse,
  MoveDef,
  MoveId,
  SnackDef,
  SnackId,
} from "./types";

export const MOVES: Record<MoveId, MoveDef> = {
  shell_up: { id: "shell_up", name: "Shell Up", summary: "Steps in: blocks 1 hit" },
  cheer: { id: "cheer", name: "Cheer", summary: "Steps in: whole team +1 ⚔" },
  tea_time: { id: "tea_time", name: "Tea Time", summary: "Steps in: +3 ♥" },
  first_bounce: {
    id: "first_bounce",
    name: "First Bounce",
   
   
    summary: "Steps in: bumps rival for 2",
  },
  tag_back: { id: "tag_back", name: "Tag Back", summary: "Knocked out: next friend +2 ⚔" },
  counter_pop: {
    id: "counter_pop",
    name: "Counter Pop",
   
   
    summary: "When hit: pops back for 1",
  },
};
export const MOVE_LIST = Object.values(MOVES);

export const SNACKS: Record<SnackId, SnackDef> = {
  berry: { id: "berry", name: "Berry", summary: "+7 ♥ at half health", eat: { when: "low", hp: 7 } },
  chili: { id: "chili", name: "Chili", summary: "+3 ⚔ as it steps in", eat: { when: "enter", atk: 3 } },
  honey: { id: "honey", name: "Honey", summary: "+4 ♥ and +2 ⚔ at half health", eat: { when: "low", hp: 4, atk: 2 } },
  acorn: { id: "acorn", name: "Acorn", summary: "Blocks the first hit" },
  chamomile: {
    id: "chamomile",
    name: "Chamomile",
   
   
    summary: "+5 ♥ when hurt. Steady Mega bar",
    eat: { when: "hurt", hp: 5 },
  },
  lucky_charm: {
    id: "lucky_charm",
    name: "Lucky Charm",
   
   
    summary: "Survives one knockout",
  },
  fizzy_pop: {
    id: "fizzy_pop",
    name: "Fizzy Pop",
   
   
    summary: "Full Mega bar and +1 ⚔ as it steps in",
    eat: { when: "enter", atk: 1, mega: true },
  },
};
export const SNACK_LIST = Object.values(SNACKS);

/** A favourite snack gives this much extra health, this Cup. */
export const FAVE_HP = 1;
/** Snacks that fit in the bag for one cup, and the most of any one kind. */
export const BAG_SIZE = 5;
export const MOST_OF_ONE = 2;

/** Always on the packing shelf. Every other snack comes out of your own pantry, so nobody is ever stuck, and a treat
 *  you bought is worth bringing. */
export const FREE_SNACKS: SnackId[] = ["berry", "acorn"];
export const isFree = (id: SnackId) => FREE_SNACKS.includes(id);
/** How many more of a snack fit in a bag of this size, with these treats at home. The free ones alone can fill it. */
export function canPack(id: SnackId, own: Partial<Record<string, number>>, bag: SnackId[], size = BAG_SIZE): number {
  const most = isFree(id) ? Math.ceil(size / FREE_SNACKS.length) : Math.min(MOST_OF_ONE, own[id] ?? 0);
  return Math.max(0, most - bag.filter((x) => x === id).length);
}
/** Fills the rest of the bag with free ones, evenly. Never touches what somebody bought. */
export function fillFree(size: number, packed: SnackId[] = []): SnackId[] {
  const bag = [...packed], left = (id: SnackId) => canPack(id, {}, bag, size);
  while (bag.length < size) bag.push([...FREE_SNACKS].sort((a, b) => left(b) - left(a))[0]);
  return bag;
}

export const FAVES: Record<DojoUnit["family"], { item: SnackId; why: string }> = {
  BTC: { item: "honey", why: "A feast fit for a castle" },
  ETH: { item: "fizzy_pop", why: "Fizzy rocket fuel" },
  SOL: { item: "lucky_charm", why: "It looks like a bonus star" },
  DOGE: { item: "berry", why: "Puppies love a treat" },
  BNB: { item: "chili", why: "Dragons like it hot" },
  LINK: { item: "chamomile", why: "Perfect before bedtime" },
  AVAX: { item: "honey", why: "Sweet as they are" },
  UNI: { item: "lucky_charm", why: "Unicorns are lucky" },
  MATIC: { item: "berry", why: "Picked from the forest floor" },
  XTZ: { item: "acorn", why: "Straight from the tree" },
};

export const loves = (u: DojoUnit, id: SnackId) => FAVES[u.family].item === id;

/** The Fini after getting this snack, and the one it handed back. Null if it already has the same one. */
export function giveSnack(unit: DojoUnit, id: SnackId): { unit: DojoUnit; back: SnackId | null } | null {
  if (unit.held === id) return null;
  const treated = loves(unit, id);
  const hp = unit.hp - (unit.treated ? FAVE_HP : 0) + (treated ? FAVE_HP : 0);
  return { unit: { ...unit, held: id, hp, treated }, back: unit.held };
}

/** Strongest first, going by simulated cups. */
const HANDY: SnackId[] = ["chili", "honey", "lucky_charm", "acorn", "berry", "chamomile", "fizzy_pop"];
/** Fills the bag for this team: what they love, then the handiest snacks. Keeps what is already in it. */
export function packFor(team: DojoUnit[], size = BAG_SIZE, packed: SnackId[] = []): SnackId[] {
  const wish = [...team.map((u) => FAVES[u.family].item), ...HANDY, ...HANDY];
  const bag = [...packed];
  for (const id of wish) if (bag.length < size && bag.filter((x) => x === id).length < MOST_OF_ONE) bag.push(id);
  return bag;
}

export interface RecapRow {
  id: SnackId | MoveId;
  name: string;
  text: string;
  worked: boolean;
}

/** What each of your Finis' held item and move did, in plain words. */
export function recapItems(battle: DojoBattleResult): { unit: DojoUnit; rows: RecapRow[] }[] {
  const end = battle.frames[battle.frames.length - 1];
  const uses = battle.frames.flatMap((f) => f.uses ?? []).filter((x) => x.side === "you");
  const stepped = new Set(
    battle.frames.slice(1).map((_, i) => battle.frames[i].you.find((u) => u.hp > 0)?.tokenId),
  );
  return end.you.map((unit) => {
    const row = (def: SnackDef | MoveDef, isHeld: boolean): RecapRow => {
      const did = uses.filter(
        (x) =>
          (x.tokenId === undefined ? x.name === unit.name : x.tokenId === unit.tokenId) && x.item === def.id,
      );
      const last: ItemUse | undefined = did[did.length - 1];
      if (isHeld) {
        const text = last ? `${last.text} · used up` : "Not needed yet. Kept for the next battle";
        return { id: def.id, name: def.name, text, worked: !!last ? last.worked : true };
      }
      const missed = !stepped.has(unit.tokenId)
        ? "Never had to step in"
        : unit.hp > 0
          ? "Not needed this time"
          : def.id === "tag_back"
            ? "No friend left to help"
            : "Knocked out before using it";
      return {
        id: def.id,
        name: `${def.name}${(unit.moveLv ?? 1) > 1 ? ` ★${unit.moveLv}` : ""}`,
        text: last
          ? def.id === "counter_pop" && did.length > 1
            ? `Popped back ${did.length} times`
            : last.text
          : missed,
        worked: !!last && last.worked,
      };
    };
    return {
      unit,
      rows: [...(unit.held ? [row(SNACKS[unit.held], true)] : []), row(MOVES[unit.move], false)],
    };
  });
}
