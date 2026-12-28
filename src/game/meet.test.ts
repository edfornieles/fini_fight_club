import { roster } from "./run/roster";
import { firstPack, friendsFor, linkFailed } from "./meet";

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
