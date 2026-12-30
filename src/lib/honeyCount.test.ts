import { beforeEach, expect, it, vi } from "vitest";
import { Play } from "./honeyCount";

let kept: Map<string, string>, said: string[];
const count = (what: string, much = 1) => void said.push(what === "secs" ? `secs ${much}` : what);
beforeEach(() => {
  kept = new Map(); said = [];
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});
const run = (p: Play, part: string | undefined, from: number, secs: number, seen = true) => { for (let i = 0; i <= secs; i++) p.tick(part, seen, (from + i) * 1000); };

it("counts nothing until the story begins", () => {
  const p = new Play(count);
  run(p, undefined, 100, 90);
  p.send();
  expect(said).toEqual([]);
});
it("counts a person once, and each part once in a play", () => {
  const p = new Play(count);
  for (const part of ["note", "game", "game", "met", "game", "feast"]) p.tick(part, true, 1000);
  expect(said).toEqual(["start", "person", "game", "feast"]);
  said = [];
  new Play(count).tick("game", true, 1000);
  expect(said).toEqual(["start", "game"]);
});
it("counts how long they waited for Begin, and stops once it's there", () => {
  const p = new Play(count);
  p.loading(false, true);
  p.opened(true);
  for (let i = 0; i < 20; i++) p.loading(false, i < 16);
  p.loading(true, true);
  for (let i = 0; i < 60; i++) p.loading(false, true);
  expect(said).toEqual(["open", "w5", "w15", "ready"]);
  said = [];
  new Play(count).opened(false);
  expect(said).toEqual(["open", "nogl"]);
});
it("counts lighter pictures only once they play", () => {
  const p = new Play(count);
  p.lighter();
  expect(said).toEqual([]);
  p.tick("note", true, 1000);
  p.lighter();
  expect(said).toEqual(["start", "light", "person"]);
});
it("adds up only the time on screen, and leaves out a phone that was asleep", () => {
  const p = new Play(count);
  p.tick("street", true, 0);
  run(p, "street", 0, 59);
  run(p, "street", 60, 600, false);
  p.tick("street", true, 5_000_000);
  p.send();
  const secs = said.filter((s) => s.startsWith("secs")).reduce((n, s) => n + Number(s.slice(5)), 0);
  expect(secs).toBeGreaterThanOrEqual(59);
  expect(secs).toBeLessThanOrEqual(62);
  p.send();
  expect(said.filter((s) => s.startsWith("secs")).length).toBeLessThanOrEqual(2);
});
it("says once that a play passed a minute and five", () => {
  const p = new Play(count);
  run(p, "street", 10, 400);
  expect(said.filter((s) => /^m\d/.test(s))).toEqual(["m1", "m5"]);
  expect(said.filter((s) => s.startsWith("secs")).length).toBe(6);
});
it("works out the bands from what each play passed", async () => {
  const { bands, long } = await import("../components/make/HoneyPlays"), all: Record<string, number> = { start: 10, m1: 8, m5: 5, m10: 2, m20: 1 };
  expect(bands((w) => all[w] ?? 0).map(([, x]) => x)).toEqual([2, 3, 3, 1, 1]);
  expect([long(5), long(245), long(120), long(90000)]).toEqual(["5 sec", "4 min 5 sec", "2 min", "25 hours"]);
});
