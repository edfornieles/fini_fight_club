import { GEAR, type GearId } from "../../game/gear";
import type { SnackKind } from "../../game/energy";
import { STREAK_GIFTS, type StreakGift } from "../../world/home";

/** One of each treat, in the middle of a sentence. */
export const A_TREAT: Record<SnackKind, string> = { berry: "a berry", acorn: "an acorn", chili: "a chili", chamomile: "chamomile tea", lucky_charm: "a lucky charm", honey: "honey", fizzy_pop: "fizzy pop", picnic: "a whole picnic" };

const list = (words: string[]) => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
/** What is in the gift on this day of the streak, in words. */
export const giftWords = (day: number, stars = true) => { const g = STREAK_GIFTS[day - 1]; return list([...(stars ? [`${g.stars} stars`] : []), ...g.snacks.map((s) => A_TREAT[s]), ...g.gear.map((x) => (x.endsWith("boots") ? "" : "a ") + GEAR[x].name)]); };
/** The best thing in it, which is the one you see. */
export const mainThing = (g: StreakGift): SnackKind | GearId => g.gear.at(-1) ?? g.snacks.at(-1)!;
