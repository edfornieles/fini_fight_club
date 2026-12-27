import { roster } from "./run/roster";
import { firstPack, firstReaction, friendsFor, linkFailed } from "./meet";

test("two different friends come along, covering the other roles", () => {
  const role = (id: number) => roster.find((f) => f.tokenId === id)!.role;
  const hand = roster.slice(0, 10).map((f) => f.tokenId);
  for (const bud of hand) {
    const team = [bud, ...friendsFor(bud, hand)];
    expect(new Set(team).size).toBe(3);
    expect(new Set(team.map(role)).size).toBe(3);
  }
});
test("a hand of one role still makes a team", () => {
  const tanks = roster.filter((f) => f.role === "tank").slice(0, 4).map((f) => f.tokenId);
  expect(friendsFor(tanks[0], tanks)).toHaveLength(2);
});
test("a narrow loss still feels like a loss, although the calm mood calls it neutral", () => {
  expect(firstReaction("sports", "neutral", "😞 Arsenal lost to Chelsea 0–1 · 2nd", "Arsenal").mood).toBe("sad");
  expect(firstReaction("sports", "neutral", "🎉 Leeds beat Hull 1–0", "Leeds").mood).toBe("happy");
  expect(firstReaction("sports", "neutral", "Leeds: no recent games", "Leeds").line).toMatch(/No recent games/);
});
test("the shared picture never says where someone lives", () => {
  for (const weather of ["clear", "rain", "snow", "storm", "wind", "frost", "fog", "grey"] as const)
    expect(firstReaction("weather", "neutral", "", "Leeds", weather).card).not.toMatch(/Leeds/);
});
test("rain is met with a leaf and a puddle, never as clouds or gloom", () => {
  expect(firstReaction("weather", "neutral", "", "Leeds", "rain").line).toMatch(/puddle/);
});
test("a missing team or town is caught", () => {
  expect(linkFailed('Couldn\'t find "asdf"')).toBe(true);
  expect(linkFailed("☀️ Sunny · 22°C in Leeds")).toBe(false);
});
test("the first pack is five different Finiboos with every role, whatever the deal", () => {
  const role = (id: number) => roster.find((f) => f.tokenId === id)!.role;
  for (let i = 0; i < 30; i++) {
    const deck = [...roster.slice(i), ...roster.slice(0, i)];
    const hand = [...deck.filter((f) => f.role === "tank").slice(0, 6), ...deck.filter((f) => f.role !== "tank").slice(0, 4)].map((f) => f.tokenId);
    const pack = firstPack(hand);
    expect(new Set(pack).size).toBe(5);
    expect(new Set(pack.map(role)).size).toBe(new Set(hand.map(role)).size);
  }
});
