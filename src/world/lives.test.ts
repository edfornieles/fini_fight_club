import { expect, it } from "vitest";
import { everyone, othersOf, pairs, pastOf, projectOf } from "./lives";
import { roster } from "../game/run/roster";

const nameOf = (id: number) => roster.find((f) => f.tokenId === id)!.name;

it("gives every Finiboo one friend and one to bicker with, never the same one", () => {
  for (const list of [pairs.FRIENDS, pairs.BICKERS]) {
    expect(new Set(list.slice(0, 15).flat().filter((x) => typeof x === "number")).size).toBe(30);
    expect(new Set(list.flat().filter((x) => typeof x === "number"))).toEqual(new Set(everyone));
  }
  for (const id of everyone) {
    const [friend, bicker] = othersOf(id, [], nameOf);
    expect(friend).toMatch(/^Your best friend is /);
    expect(friend.split(".")[0].slice(20)).not.toBe(bicker.split(".")[0].slice(27));
    expect(friend + bicker).not.toMatch(/[{}]|undefined/);
  }
});
it("talks about pairs by the right names", () => {
  for (const list of [pairs.FRIENDS, pairs.BICKERS]) for (const [a, b, words] of list) for (const [, id] of words.matchAll(/\{(\d+)\}/g)) expect([a, b]).toContain(Number(id));
});
it("knows who is on the team, by the names they've been given", () => {
  const said = othersOf(1207, [1207, 1, 10], (id) => (id === 10 ? "Killer" : nameOf(id)));
  expect(said).toHaveLength(3);
  expect(said[0]).toContain(", who is on your team");
  expect(said[2]).toBe("Killer is on your team. Will argue that it isn't arguing. Always the first to say sorry properly.");
});
it("knows one that is only mentioned, once", () => {
  expect(othersOf(1207, [1207], nameOf, [1068, 1, 1207])).toHaveLength(3);
  expect(othersOf(1207, [1207], nameOf, [1068])[2]).toMatch(/^Comet is a Finiboo you know from around\. Never hurries/);
});
it("moves a project on every six days, and round again", () => {
  const now = Date.parse("2026-12-28T12:00:00Z"), day = 864e5;
  const steps = Array.from({ length: 30 }, (_, i) => projectOf(1077, now + i * day));
  expect(new Set(steps).size).toBe(5);
  expect(projectOf(1077, now + 30 * day)).toBe(steps[0]);
  expect(projectOf(999999, now)).toBeNull();
});
it("tells more of its past to a closer friend", () => {
  expect([0, 1, 2, 3].map((bond) => pastOf(1068, bond).length)).toEqual([1, 2, 3, 3]);
  expect(pastOf(999999, 3)).toEqual([]);
});
it("keeps every line short enough for the chat", () => {
  for (const id of everyone) {
    for (let d = 0; d < 30; d += 6) expect(projectOf(id, d * 864e5)!.length).toBeLessThan(900);
    for (const x of [...pastOf(id, 3), ...othersOf(id, [1, 10, 112], nameOf)]) expect(x.length).toBeLessThan(400);
  }
});
