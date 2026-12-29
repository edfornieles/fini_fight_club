import { describe, expect, it } from "vitest";
import { type Calm, type Deed, KNACK_SOOTHES, levelOf, needsAnother, now, type Pal, recent, replay, type What, would } from "./pal";
import { answer, delivered, LINES, noted, story } from "./words";

const T = Date.UTC(2027, 0, 5, 16), MIN = 60_000, HOUR = 60 * MIN;
const friends = (n: number) => (["hum", "cocoa", "breathe", "brush", "hum"] as Calm[]).slice(0, n).map((knack, seat) => ({ seat, nick: seat, knack }));
const pal = (list: [number, What, number, string?][], n = 2): Pal => ({ id: "p", fini: 1207, friends: friends(n), deeds: list.map(([seat, what, min, extra], i) => ({ id: `d${i}`, seat, what, extra, at: T + min * MIN })) });
const wrecked = (n = 2) => pal([[0, "fizzy", 0], [0, "race", 1], [0, "race", 2], [0, "late", 3], [0, "poke", 4], [0, "poke", 5], [0, "fizzy", 6]], n);

describe("a Finiboo two friends share", () => {
  it("likes the first few of most things", () => expect(now(pal([[0, "treat", 0], [0, "treat", 1], [0, "race", 2], [0, "poke", 3]]), T + 4 * MIN).level).toBe("calm"));
  it("never minds anyone being away", () => {
    expect(now(pal([]), T + 1e12).much).toBe(0);
    expect(story(pal([]), 1, 0, T + 1e12)).toEqual([]);
  });
  it("can be driven to a meltdown, and then says no", () => {
    const p = wrecked(), at = T + 7 * MIN;
    expect(now(p, at)).toMatchObject({ level: "meltdown", culprit: 0 });
    expect(would(p, { id: "x", seat: 1, what: "treat", at }).ok).toBe(false);
  });
  it("can't be put right by whoever did it, however hard they try", () => {
    const p = wrecked(), sorry: Deed[] = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, seat: 0, what: "hum", at: T + (7 + i) * MIN }));
    const after = { ...p, deeds: [...p.deeds, ...sorry] };
    expect(now(after, T + 16 * MIN).level).toBe("wobbly");
    expect(needsAnother(after, 0, T + 16 * MIN)).toBe(true);
  });
  it("can be put right by the friend, quickest with their own knack", () => {
    const tries = (what: Calm) => { let p = wrecked(), n = 0; while (now(p, T + 8 * MIN).level !== "calm") p = { ...p, deeds: [...p.deeds, { id: `f${++n}`, seat: 1, what, at: T + 8 * MIN }] }; return n; };
    expect(tries("cocoa")).toBe(2);
    expect(tries("brush")).toBe(3);
    expect(KNACK_SOOTHES).toBeLessThan(85);
  });
  it("sleeps off the worst of days by morning, with nobody's help", () => expect(now(wrecked(), T + 10.2 * HOUR).much).toBe(0));
  it("lets someone on their own calm it all the way", () => {
    const p = wrecked(1);
    p.deeds.push(...[7, 8, 9].map((m, i): Deed => ({ id: `a${i}`, seat: 0, what: "hum", at: T + m * MIN })));
    expect(now(p, T + 9 * MIN).level).toBe("calm");
  });
  it("works the same with five, any of whom can help", () => {
    const p = wrecked(5);
    p.deeds.push({ id: "z1", seat: 4, what: "hum", at: T + 8 * MIN }, { id: "z2", seat: 2, what: "breathe", at: T + 8 * MIN });
    expect(now(p, T + 8 * MIN).level).toBe("calm");
  });
  it("comes to the same answer whatever order the deeds arrive in", () => {
    const p = wrecked();
    expect(replay({ ...p, deeds: [...p.deeds].reverse() }).fuss).toEqual(replay(p).fuss);
  });
  it("never goes past the top or below nothing", () => {
    for (let s = 0; s < 40; s++) {
      const all: What[] = ["treat", "fizzy", "race", "poke", "late", "hum", "cocoa", "breathe", "brush"];
      const p = pal(Array.from({ length: 60 }, (_, i) => [(i * s) % 2, all[(i * 7 + s * 3) % 9], i * 2] as [number, What, number]));
      const { much, by } = now(p, T + 121 * MIN);
      expect(much).toBeGreaterThanOrEqual(0);
      expect(much).toBeLessThanOrEqual(100.0001);
      by.forEach((n) => expect(n).toBeGreaterThanOrEqual(0));
    }
  });
  it("forgets after a week", () => expect(recent(wrecked().deeds, T + 8 * 24 * HOUR)).toEqual([]));
  it("changes level where it says", () => expect([0, 24, 25, 55, 85].map(levelOf)).toEqual(["calm", "calm", "wobbly", "frazzled", "meltdown"]));
});

describe("what it says", () => {
  it("tells the friend the whole story, its own way", () => {
    const [first] = story(wrecked(), 1, 0, T + 7 * MIN);
    expect(first).toContain("Captain");
    expect(first).toContain("Two fizzy pops, three races".replace("three", "two"));
    expect(story(wrecked(), 0, 0, T + 7 * MIN)).toEqual([]);
  });
  it("tells whoever did it who put it right", () => {
    const p = wrecked();
    p.deeds.push({ id: "c1", seat: 1, what: "cocoa", at: T + 8 * MIN }, { id: "c2", seat: 1, what: "cocoa", at: T + 9 * MIN });
    expect(story(p, 0, 0, T + 10 * MIN).join(" ")).toContain("Noodles sorted me out. It was the cocoa");
  });
  it("passes on every message without a gap, and only messages we wrote", () => {
    for (const l of LINES) for (let i = 0; i < 6; i++) expect(delivered(pal([]), { id: `m${i}`, seat: 1, what: "tell", extra: l.id, at: T })).toMatch(/Noodles/);
    expect(delivered(pal([]), { id: "m", seat: 1, what: "tell", extra: "rude words", at: T })).not.toContain("rude");
  });
  it("asks for the other one when you can't finish it", () => {
    const p = wrecked(), d: Deed = { id: "s", seat: 0, what: "hum", at: T + 7 * MIN }, r = would(p, d);
    expect(r.stuck).toBe(true);
    expect(answer(p, d, r)).toContain("I want Noodles");
  });
  it("has a line in the book for everything", () => { for (const d of replay(wrecked()).done) expect(noted(wrecked(), d)).toMatch(/^Captain .+[.!]$/); });
  it("never makes anyone feel bad for being away", () => {
    const all = JSON.stringify(LINES) + story(wrecked(), 1, 0, T + 7 * MIN).join();
    expect(all).not.toMatch(/miss(ed|ing)? you|where (were|are|have) you|forgot(ten)? me|left me|days since/i);
  });
});
