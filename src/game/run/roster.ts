import { roleForClan, type FamilyRole } from "../familyRoles";
import { genOne } from "./genOne";

// One representative per family and clan role. The same ID has a local
// portrait in clan-finis and a rigged model through the asset proxy.
const families = {
  BTC: [
    ["Soldiers", 1077, 1, "Pip", "Start · Shield the friend behind"],
    ["Cooks", 1029, 2, "Toast", "Faint · Front friend gains 2 attack"],
    ["Artists", 1081, 5, "Doodle", "End turn · Everyone gains 1 HP"],
  ],
  ETH: [
    ["Crytelli", 1068, 3, "Comet", "Hurt · Hit a random rival for 1"],
    ["Pinken", 1046, 1, "Nova", "Start · Hit the last rival for 2"],
    ["Tulips", 1045, 2, "Orbit", "Faint · Call a 1/1 Star"],
  ],
  DOGE: [
    ["Beats", 121, 4, "Bongo", "Friend faints · Gain +2/+2"],
    ["Richies", 1083, 1, "Wags", "Start / Buy · Give a friend +1 attack"],
    ["Students", 1024, 1, "Scout", "Faint / Sell · Give all friends +1 HP"],
  ],
  BNB: [
    ["Breezy Dragons", 1179, 5, "Breeze", "Start · Shield a random friend"],
    ["Flame Dragons", 1095, 3, "Ember", "Before attack · Gain 1 attack per Drakeling"],
    ["Splash Dragons", 10, 3, "Ripple", "Faint · Fully heal the friend behind"],
  ],
  UNI: [
    ["Rainbow Splats", 1214, 1, "Prism", "End turn · Gain 1 HP"],
    ["Twinkles", 1004, 2, "Twix", "Hurt · Gain 2 attack"],
    ["Candy Kids", 1052, 4, "Minty", "End turn · Give +1/+1 to the friend ahead"],
  ],
  SOL: [
    ["Sarks", 1075, 2, "Bolt", "Start · Gain 3 HP"],
    ["Ginza", 1145, 4, "Zip", "Before attack · Zap the last rival for 1"],
    ["Matri", 1030, 2, "Pixel", "Start · Give the front friend 3 HP"],
  ],
  LINK: [
    ["Clouds", 1563, 6, "Nimbus", "Start · Shield self"],
    ["Suntran", 1071, 5, "Sunny", "Faint · Hit every rival for 2"],
    ["Inner Seers", 1565, 6, "Luna", "Start · Give all friends +2/+2"],
  ],
  AVAX: [
    ["Sweeties", 1207, 4, "Floss", "Hurt · Friend behind gains +1/+1"],
    ["Funsies", 112, 3, "Jelly", "Start · Hit the front rival for 3"],
    ["Choccies", 1020, 1, "Cocoa", "Faint · Next friend gains 3 HP"],
  ],
  MATIC: [
    ["Feeders", 2078, 3, "Button", "Faint · Shield the friend behind"],
    ["Coral Kids", 1003, 6, "Coral", "Start · Gain 2 attack per friend"],
    ["Rainbow Squad", 1034, 5, "Truffle", "End turn · Give front friend 2 attack"],
  ],
  XTZ: [
    ["Leafies", 1039, 2, "Fern", "Friend ahead faints · Gain 3 HP"],
    ["Reedies", 1251, 6, "Reed", "Before attack · Gain 3 attack"],
    ["Stickies", 1, 3, "Twiggy", "Start · Give all friends 2 HP"],
  ],
} as const satisfies Record<string, readonly (readonly [string, number, number, string, string])[]>;

export type Fini = {
  family: keyof typeof families;
  clan: string;
  role: FamilyRole;
  tokenId: number;
  /** Which generation it came out in. The original ten thousand are all the first. */
  gen: number;
  /** A new special that could only be had for a while: what its card says instead of a number out of 10,000. */
  only?: string;
  name: string;
  tier: number;
  ability: string;
  atk: number;
  hp: number;
  owned: boolean;
  merges: number;
  shield: boolean;
  honey: boolean;
  boost: number;
};
function fini(family: Fini["family"], clan: string, tokenId: number, tier: number, name: string, ability: string): Fini {
  const role = roleForClan(clan);
  return {
    family,
    clan,
    role,
    tokenId,
    gen: 1,
    name,
    tier,
    ability,
    atk: { tank: 2, striker: 4, healer: 3 }[role] + tier - 1,
    hp: { tank: 6, striker: 3, healer: 4 }[role] + tier - 1,
    owned: false,
    merges: 0,
    shield: false,
    honey: false,
    boost: 0,
  };
}
/** The first thirty, one for each family and role. Battles are balanced around them. */
export const firstThirty: Fini[] = (Object.keys(families) as Fini["family"][]).flatMap((family) =>
  families[family].map(([clan, tokenId, tier, name, ability]) => fini(family, clan, tokenId, tier, name, ability)),
);
const abilities = new Map(firstThirty.map((f) => [skill(f), f.ability]));
/** Everyone an ordinary pack or a rival team can hold. What one can do in a battle depends on its family and role, so they share the thirty abilities. */
export const ordinary: Fini[] = [
  ...firstThirty,
  ...genOne.flatMap(([family, clan, them]) =>
    them.split(", ").map((one) => {
      const [, id, tier, name] = /^(\d+) (\d) (.+)$/.exec(one)!,
        f = fini(family as Fini["family"], clan, +id, +tier, name, "");
      f.ability = abilities.get(skill(f))!;
      return f;
    }),
  ),
];
/** New specials, made after the original 10,000, so their numbers start above them. Each can be had for one month (fini_visitors()
 *  in the database says when) and is kept for good. How one is made: scripts/new-fini/README.md */
const NEW: [Fini["family"], number, number, string][] = [["DOGE", 11818, 5, "Marxiboo"], ["BTC", 11820, 5, "Aliboo"], ["DOGE", 11821, 5, "Jenboo"]];
/** Every Finiboo there is in the game. */
export const roster: Fini[] = [
  ...ordinary,
  ...NEW.map(([family, id, tier, name]) => {
    const f = fini(family, "Specials", id, tier, name, "");
    return { ...f, only: "One month only", ability: abilities.get(skill(f))! };
  }),
];
/** Models of 8 to 19 MB. Fine to open on purpose, too much to send someone as a surprise. */
const HEAVY = new Set([351, 360, 3787, 6090, 6588, 7648, 8320]);
/** Everyone as strong as this one and with the same role: who can stand in for it without changing a battle. */
export const likeIt = (f: Fini) => ordinary.filter((x) => x.role === f.role && x.tier === f.tier && !HEAVY.has(x.tokenId));
export const level = (f: Fini) => (f.merges >= 5 ? 3 : f.merges >= 2 ? 2 : 1);
export function skill(f: Fini) {
  return f.family + "-" + f.role;
}
export const treats = [
  { name: "Strawberry", icon: "🍓", tier: 1, detail: "+1 attack and +1 HP" },
  { name: "Cookie", icon: "🍪", tier: 1, detail: "+2 HP" },
  { name: "Honey", icon: "🍯", tier: 2, detail: "Call a 1/1 Bee on faint each battle" },
  { name: "Gumdrop", icon: "🍬", tier: 2, detail: "+3 attack next battle" },
  { name: "Acorn", icon: "🌰", tier: 3, detail: "Block one hit each battle" },
] as const;
export type Treat = (typeof treats)[number];
