import type { DojoUnit } from "./types";

// The family supplies a condition, the clan's role determines the benefit.
// Signatures fire once, on entry, independently of the equipped scroll.
type Unit = DojoUnit;
type Rule = [string, string, (u: Unit, foe: Unit, index: number) => boolean];
const rules: Record<Unit["family"], Rule> = {
  BTC: ["Castle", "Leading the team", (_, __, i) => i === 0],
  ETH: ["Orbit", "Entering after a friend", (_, __, i) => i > 0],
  SOL: ["Pulse", "Facing a stronger attack", (u, f) => u.atk < f.atk],
  DOGE: ["Paw", "Carrying an item", (u) => !!u.held],
  BNB: ["Rainbow", "Facing more health", (u, f) => u.hp < f.hp],
  LINK: ["Stardust", "Playing second", (_, __, i) => i === 1],
  AVAX: ["Frost", "Facing a rival with an item", (_, f) => !!f.held],
  UNI: ["Bloom", "Carrying no item", (u) => !u.held],
  MATIC: ["Sugar", "Playing last", (_, __, i) => i === 2],
  XTZ: ["Clover", "Facing a different role", (u, f) => u.role !== f.role],
};
export function signature(u: Unit) {
  const [theme, condition, ready] = rules[u.family];
  const [title, effect] = {
    tank: ["Guard", "+2 health"],
    striker: ["Dash", "+1 attack"],
    healer: ["Gift", "+3 health to the next friend, or +1 to self if last"],
  }[u.role];
  return { name: theme + " " + title, condition, effect, ready };
}
