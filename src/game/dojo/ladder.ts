export const cups = [
  { id: "meadow", name: "Meadow", icon: "🌱", hearts: 3, prize: "Meadow Ribbon" },
  { id: "sunset", name: "Sunset", icon: "🌅", hearts: 2, prize: "Lantern Crest" },
  { id: "moonlit", name: "Moonlit", icon: "🌙", hearts: 1, prize: "Sensei Seal" },
] as const;
export type Tier = (typeof cups)[number]["id"];
export const cupFor = (tier?: Tier) => cups.find((c) => c.id === tier) ?? cups[0];
export const unlocked = (wins: Partial<Record<Tier, number>>, index: number) =>
  index === 0 || !!wins[cups[index - 1].id];
