/**
 * Everything you can buy, who loves it, and what giving it does.
 *
 * The rules in one breath: snacks are eaten once and last the whole cup.
 * Held items are ONE-USE tactical gear — consumed only when they trigger in
 * battle (kept for next round if unused!). Each Fini has one move that can
 * level up from ★1 → ★2 → ★3 when you buy a matching scroll.
 */
import { familyMultiplier } from "./matchups";
import type {
  DojoBattleResult,
  DojoOffer,
  DojoUnit,
  ItemUse,
  MoveDef,
  MoveId,
  SnackDef,
  SnackId,
} from "./types";

export const MOVES: Record<MoveId, MoveDef> = {
  shell_up: { id: "shell_up", name: "Shell Up", icon: "🛡️", cost: 3, summary: "Steps in: blocks 1 hit" },
  cheer: { id: "cheer", name: "Cheer", icon: "📣", cost: 3, summary: "Steps in: whole team +1 ⚔" },
  tea_time: { id: "tea_time", name: "Tea Time", icon: "🍵", cost: 3, summary: "Steps in: +3 ♥" },
  first_bounce: {
    id: "first_bounce",
    name: "First Bounce",
    icon: "⚡",
    cost: 3,
    summary: "Steps in: bumps rival for 2",
  },
  tag_back: { id: "tag_back", name: "Tag Back", icon: "🔁", cost: 3, summary: "Knocked out: next friend +2 ⚔" },
  counter_pop: {
    id: "counter_pop",
    name: "Counter Pop",
    icon: "💥",
    cost: 3,
    summary: "When hit: pops back for 1",
  },
};
export const MOVE_LIST = Object.values(MOVES);

export const SNACKS: Record<SnackId, SnackDef> = {
  berry: { id: "berry", name: "Berry", icon: "🍓", cost: 2, summary: "+2 ♥ this Cup" },
  chili: { id: "chili", name: "Chili", icon: "🌶️", cost: 3, summary: "+2 ⚔ this Cup" },
  honey: { id: "honey", name: "Honey", icon: "🍯", cost: 3, summary: "+1 ⚔ and +1 ♥ this Cup" },
  acorn: { id: "acorn", name: "Acorn", icon: "🌰", cost: 3, summary: "Blocks the first hit", held: true },
  chamomile: {
    id: "chamomile",
    name: "Chamomile",
    icon: "🫖",
    cost: 2,
    summary: "+3 ♥ after the first hurt",
    held: true,
  },
  lucky_charm: {
    id: "lucky_charm",
    name: "Lucky Charm",
    icon: "⭐",
    cost: 4,
    summary: "Survives one knockout",
    held: true,
  },
  fizzy_pop: {
    id: "fizzy_pop",
    name: "Fizzy Pop",
    icon: "🥤",
    cost: 2,
    summary: "Starts with 2 of 3 Mega stars",
    held: true,
  },
};
export const SNACK_LIST = Object.values(SNACKS);

/** A favourite snack gives this much extra health, this Cup. */
export const FAVE_HP = 1;
/** Coins back when a held item or move is swapped for another. */
export const TRADE_IN = 1;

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

export const loves = (u: DojoUnit, offer: DojoOffer) => FAVES[u.family].item === offer.item.id;

/** The Fini after getting this, and any coins back. Null if invalid or already maxed. */
export function giveItem(unit: DojoUnit, offer: DojoOffer): { unit: DojoUnit; refund: number } | null {
  const next = { ...unit };
  if (offer.kind === "move") {
    if (unit.move === offer.item.id) {
      const lv = unit.moveLv ?? 1;
      if (lv >= 3) return null;
      next.moveLv = (lv + 1) as 2 | 3;
      return { unit: next, refund: 0 };
    }
    next.move = offer.item.id;
    next.moveLv = 1;
    return { unit: next, refund: TRADE_IN };
  }
  if (offer.item.held) {
    if (unit.held === offer.item.id) return null;
    next.held = offer.item.id;
  } else {
    next.hp += { berry: 2, honey: 1 }[offer.item.id as string] ?? 0;
    next.atk += { chili: 2, honey: 1 }[offer.item.id as string] ?? 0;
  }
  if (loves(unit, offer)) next.hp += FAVE_HP;
  return { unit: next, refund: offer.item.held && unit.held ? TRADE_IN : 0 };
}

/** One short line on how well this would suit a Fini facing `rival`. */
export function advice(unit: DojoUnit, offer: DojoOffer, rival: DojoUnit): { text: string; good: boolean } {
  const id = offer.item.id;
  const plus = (text: string, good = true) => ({ text, good });
  if (offer.kind === "move" && unit.move === id) {
    const lv = unit.moveLv ?? 1;
    return lv >= 3 ? plus("Max level (★★★)", false) : plus(`Power up to ★${lv + 1}!`);
  }
  const had =
    offer.kind === "move" ? MOVES[unit.move] : offer.item.held && unit.held ? SNACKS[unit.held] : null;
  if (had?.id === id) return plus("Already holding it", false);
  if (loves(unit, offer)) return plus(`Favourite! Extra +${FAVE_HP} ♥`);
  if ((id === "acorn" && unit.move === "shell_up") || (id === "shell_up" && unit.held === "acorn"))
    return plus("Two shields!");
  if (id === "tag_back" || id === "cheer")
    return plus(id === "cheer" ? "Best going first" : "Best not going last");
  if ((id === "chili" || id === "honey") && familyMultiplier(unit.family, rival.family) > 1)
    return plus(`Extra strong on ${rival.name}`);
  const danger = Math.max(1, Math.round(rival.atk * familyMultiplier(rival.family, unit.family)));
  if (id === "chamomile" && danger >= unit.hp) return plus("Too fragile to sip it", false);
  if (id === "acorn" || id === "shell_up") return plus(`Would stop ${danger} from ${rival.name}`);
  if (id === "fizzy_pop" && danger * 2 >= unit.hp) return plus("May not last to a Mega", false);
  if (offer.kind === "snack" && offer.item.held)
    return had ? plus(`Swaps out ${had.icon} ${had.name}`) : plus("1-use · kept if unused");
  return had ? plus(`Swaps out ${had.icon} ${had.name}`) : plus("Lasts all cup");
}

export interface RecapRow {
  icon: string;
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
        const text = last ? `${last.text} · used up` : "Unused — kept for next round!";
        return { icon: def.icon, name: def.name, text, worked: !!last ? last.worked : true };
      }
      const missed = !stepped.has(unit.tokenId)
        ? "Never had to step in"
        : unit.hp > 0
          ? "Not needed this time"
          : def.id === "tag_back"
            ? "No friend left to help"
            : "Knocked out before using it";
      return {
        icon: def.icon,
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
