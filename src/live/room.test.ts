import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVERY, GONE, isCode, newCode, numberFrom, Room, type OpenLine } from "./room";

type Play = { score: number };
const fits = (x: unknown): x is Play => typeof (x as Play)?.score === "number";
/** Everyone on the same line, with a way to cut somebody off. */
function net() {
  const all = new Map<string, { hear: (m: unknown) => void; cut: boolean }>();
  const open = (name: string): OpenLine => (_, { hear, up }) => {
    all.set(name, { hear, cut: false });
    queueMicrotask(() => up(true));
    return {
      send: (m) => {
        if (all.get(name)!.cut) return;
        for (const [other, x] of all) if (other !== name && !x.cut) x.hear(structuredClone(m));
      },
      close: () => void all.delete(name),
    };
  };
  return { join: (who: string, score = 0) => new Room<Play>("code", open(who), { who, play: { score } }, fits), all };
}
const rooms: Room<Play>[] = [];
beforeEach(() => void vi.useFakeTimers());
afterEach(() => { rooms.splice(0).forEach((r) => r.close()); vi.useRealTimers(); });
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe("a room for two", () => {
  it("finds the other one, whoever comes first, and keeps up with them", async () => {
    const { join } = net(), a = join("a", 1);
    rooms.push(a);
    await settle(20000);
    expect(a.view.here).toBe(false);
    const b = join("b", 2);
    rooms.push(b);
    await settle();
    expect([a.view.theirs, b.view.theirs]).toEqual([{ score: 2 }, { score: 1 }]);
    a.say({ score: 9 });
    b.wave();
    expect(b.view.theirs).toEqual({ score: 9 });
    expect(a.view.waves).toBe(1);
  });
  it("makes good a lost message, and notices when they have gone", async () => {
    const { join, all } = net(), a = join("a"), b = join("b");
    rooms.push(a, b);
    await settle();
    all.get("a")!.cut = true;
    a.say({ score: 5 });
    await settle(GONE + EVERY);
    expect([a.view.here, b.view.here]).toEqual([false, false]);
    all.get("a")!.cut = false;
    await settle(EVERY);
    expect([a.view.here, b.view.here]).toEqual([true, true]);
    expect(b.view.theirs).toEqual({ score: 5 });
  });
  it("keeps a third person out, and tells them so", async () => {
    const { join } = net(), a = join("a", 1), b = join("b", 2);
    rooms.push(a, b);
    await settle();
    const c = join("c", 3);
    rooms.push(c);
    await settle(EVERY * 2);
    expect(c.view.full).toBe(true);
    expect([a.view.theirs, b.view.theirs]).toEqual([{ score: 2 }, { score: 1 }]);
  });
  it("puts up with nonsense from anyone who has the link", async () => {
    const { join, all } = net(), a = join("a");
    rooms.push(a);
    await settle();
    for (const m of [null, 4, "hi", {}, { who: "x", n: 1, waves: 0, play: { score: "9" } }, { who: 3, n: 1, waves: 0, play: { score: 1 } }]) all.get("a")!.hear(m);
    expect(a.view.theirs).toBeUndefined();
  });
  it("does not go back to an older message", async () => {
    const { join, all } = net(), a = join("a");
    rooms.push(a);
    await settle();
    all.get("a")!.hear({ who: "b", n: 5, waves: 0, play: { score: 5 } });
    all.get("a")!.hear({ who: "b", n: 4, waves: 0, play: { score: 4 } });
    expect(a.view.theirs).toEqual({ score: 5 });
  });
  it("makes codes that fit in a link", () => {
    expect(new Set(Array.from({ length: 50 }, () => newCode())).size).toBe(50);
    expect(isCode(newCode())).toBe(true);
    expect(isCode("<script>12")).toBe(false);
    expect(numberFrom("a")).not.toBe(numberFrom("b"));
  });
});
