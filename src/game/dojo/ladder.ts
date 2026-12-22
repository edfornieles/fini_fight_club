// New teams only get the Acorn Cup; the others open as the team's combined XP grows.
// (Acorn keeps the id "meadow" so earlier wins still count.)
export const cups = [
  { id: "meadow", name: "Acorn", icon: "🌰", hearts: 3, prize: "Acorn Ribbon", needXp: 0, place: "Acornwood Glade", theme: { grass: "#8fd16a", rock: "#a4744d", metal: "#d9a441", tree: "#4f9e4a", glow: "#ffe9a3" }, sky: ["#bfe7ff", "#fff4cf"] },
  { id: "sunset", name: "Beach", icon: "🏖️", hearts: 2, prize: "Sunny Shell", needXp: 300, place: "Splash Bay", theme: { grass: "#f6dc9a", rock: "#c98f5a", metal: "#ffffff", tree: "#3fae5a", glow: "#7fe3ff", beach: true }, sky: ["#7fd8f5", "#fff1c4"] },
  { id: "moonlit", name: "Electric", icon: "⚡", hearts: 1, prize: "Thunder Crest", needXp: 900, place: "Voltara", theme: { grass: "#2fd6e8", rock: "#2b3550", metal: "#7ff3ff", tree: "#b48cff", glow: "#5ff0ff", scifi: true }, sky: ["#1b2140", "#3a2f6e"] },
] as const;
export type Tier = (typeof cups)[number]["id"];
export const cupFor = (tier?: Tier) => cups.find((c) => c.id === tier) ?? cups[0];
export const unlocked = (teamXp: number, index: number) => teamXp >= cups[index].needXp;
