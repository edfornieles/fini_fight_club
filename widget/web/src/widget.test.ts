import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { roster } from "../../../src/game/run/roster";

const java = (f: string) => readFileSync(new URL(`../../android/app/src/main/java/boo/fini/widget/${f}.java`, import.meta.url), "utf8");

let game: typeof import("./game"), chat: typeof import("./chat"), families: typeof import("./families"), places: { source: string }[];
beforeAll(async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  [game, chat, families] = await Promise.all([import("./game"), import("./chat"), import("./families")]);
  places = (await import("./sources")).SOURCES.map((s) => ({ source: s.id }));
});

describe("packs", () => {
  it("are always new, spread across families, with something special in the first", () => {
    for (let i = 0; i < 300; i++) {
      const p = game.drawPack([], game.PACK), f = p.map((id) => game.byId.get(id)!);
      expect(new Set(p).size).toBe(5);
      expect(new Set(f.map((x) => x.family)).size).toBe(5);
      expect(Math.max(...f.map((x) => families.rarity(x).stars))).toBeGreaterThanOrEqual(3);
    }
  });
  it("finish the collection without repeats", () => {
    let own: number[] = [];
    while (own.length < roster.length) own = [...own, ...game.drawPack(own, game.NEXT_PACK)];
    expect(new Set(own).size).toBe(30);
    expect(game.drawPack(own, 3)).toEqual([]);
  });
  it("cost the same in the app and on the widget", () => {
    expect(java("Care")).toContain(`HEARTS_PER_PACK = ${game.HEARTS_PER_PACK}`);
  });
});

describe("the collection", () => {
  it("shows every Fini once, by family and by clan", () => {
    game.useGame.setState({ finis: [roster[0].tokenId] });
    for (const by of ["family", "clan"] as const) {
      const s = game.shelves(by), all = s.flatMap((x) => x.clans.flatMap((c) => c.finis));
      expect(all.length).toBe(30);
      expect(new Set(all).size).toBe(30);
      expect(s.reduce((n, x) => n + x.have, 0)).toBe(1);
      expect(s.map((x) => x.title)).toEqual([...s.map((x) => x.title)].sort((a, b) => a.localeCompare(b)));
    }
  });
  it("never shows the old internal family codes", () => {
    for (const x of game.shelves("clan").concat(game.shelves("family"))) expect(x.title).not.toMatch(/^[A-Z]{3,5}$/);
  });
});

describe("links", () => {
  it("offers only what the phone can read", () => {
    const read = java("Sources");
    for (const { source } of places) if (source !== "daylight") expect(read.includes(`"${source}"`), source).toBe(true); // daylight is what it falls back to
  });
});

describe("chat", () => {
  it.each(["I want to die", "i wanna die", "im going to kill myself", "thinking about suicide", "I don’t want to be here", "there is no point in living", "I keep hurting myself", "kms", "everyone would be better off without me", "I might overdose"])("stops being cute for: %s", (s) => expect(chat.inCrisis(s)).toBe(true));
  it.each(["my phone died", "this game is killing me", "we got killed 4-0", "I'm dying to see you", "you're killing me", "cut the cake", "tell me a joke"])("carries on for: %s", (s) => expect(chat.inCrisis(s)).toBe(false));
  it("remembers what you love, and says so", () => {
    const t = { name: "Pip", reading: null, told: [], full: 3, hour: 12, hearts: 0 };
    const a = chat.reply("I love pancakes!", t, 1);
    expect(a.remember).toBe("you love pancakes");
    expect(chat.reply("what do you remember?", { ...t, told: [a.remember!] }, 0).text).toContain("you love pancakes");
  });
  it("answers with the real news", () => {
    const reading = { mood: "sad", pose: "", subject: "Leeds", headline: "Raining, 9°C", detail: "", say: "I'm under a leaf.", sky: "rain", series: [], at: 0, problem: "" } as const;
    expect(chat.reply("what's the weather?", { name: "Pip", reading: { ...reading, series: [] }, told: [], full: 3, hour: 12, hearts: 0 }, 0).text).toContain("raining, 9°C");
  });
});
