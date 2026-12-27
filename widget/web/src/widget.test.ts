import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { roster } from "../../../src/game/run/roster";

const java = (f: string) => readFileSync(new URL(`../../android/app/src/main/java/boo/fini/widget/${f}.java`, import.meta.url), "utf8");

let visits: typeof import("./visits"), POSES: typeof import("./props").POSES, LOOP: typeof import("./clips").LOOP, ALWAYS: string[], posesOf: typeof import("./sources").posesOf;
let game: typeof import("./game"), chat: typeof import("./chat"), families: typeof import("./families"), places: { source: string }[];
beforeAll(async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  [game, chat, families] = await Promise.all([import("./game"), import("./chat"), import("./families")]);
  const sources = await import("./sources");
  places = sources.SOURCES.map((s) => ({ source: s.id }));
  posesOf = sources.posesOf;
  vi.stubGlobal("addEventListener", () => {});
  visits = await import("./visits");
  ({ POSES } = await import("./props"));
  ({ LOOP } = await import("./clips"));
  ({ ALWAYS } = await import("./shooter"));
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
  it("every pose the phone asks for exists, and gets photographed for that link", () => {
    const asked = [...java("Sources").matchAll(/r\.pose = ([^;]+);/g)].flatMap((m) => [...m[1].replace(/"\w+"(?=\))/g, "").matchAll(/"(\w+)"/g)].map((x) => x[1]));
    expect(asked.length).toBeGreaterThan(20);
    const taken = new Set([...places.flatMap(({ source }) => posesOf(source)), "asleep"]);
    for (const pose of asked) { expect(Object.keys(POSES), pose).toContain(pose); expect([...taken], pose).toContain(pose); }
    for (const pose of taken) expect(asked, pose).toContain(pose);
    for (const p of Object.values(POSES)) expect(Object.values(LOOP).map((l) => l.clip)).toContain(p.clip);
    for (const [, pose] of java("FiniWidget").matchAll(/react\(c, m, id, (?:full \? "\w+" : )?"(\w+)"/g)) expect(ALWAYS).toContain(pose);
    for (const [, pose] of java("Visits").matchAll(/(?:\?|:) "(\w+)"/g)) expect(ALWAYS).toContain(pose);
  });
});

describe("visits", () => {
  const ALL = [1077, 1068, 1046, 10, 1095], other = readFileSync(new URL("../../android/app/src/test/java/boo/fini/widget/VisitsTest.java", import.meta.url), "utf8");
  const [, guests, bonds] = other.match(/assertEquals\("([\d ]+)"[\s\S]+?assertEquals\("([\d ]+)"/)!;
  it("agree with the widget", () => {
    const seen: number[] = [];
    for (let day = 1; day <= 3; day++) for (let hour = 0; hour < 24; hour += 3) seen.push(visits.guestOf(1077, ALL, new Date(2026, 11, day, hour, 30)));
    expect(seen.join(" ")).toBe(guests);
    expect([[1077, 1068, 0], [1068, 1077, 0], [10, 1095, 0], [1046, 1077, 0], [10, 1095, 1]].map(([a, b, same]) => visits.bondOf(a, b, !!same)).join(" ")).toBe(bonds);
  });
  it("have something to say, with names in it", () => {
    for (const bond of [0, 1, 2, 3] as const) for (let n = 0; n < 6; n++) for (const [, line] of visits.chatter(bond, n, { a: "Pip", b: "Dot" }, n > 3 ? "rain" : "")) { expect(line).not.toMatch(/[{}]/); expect(line.length).toBeLessThan(60); }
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
    const reading = { mood: "sad", subject: "Leeds", headline: "Raining, 9°C", detail: "", say: "I'm under a leaf.", sky: "rain", series: [], at: 0, problem: "", pose: "rain" } as const;
    expect(chat.reply("what's the weather?", { name: "Pip", reading: { ...reading, series: [] }, told: [], full: 3, hour: 12, hearts: 0 }, 0).text).toContain("raining, 9°C");
  });
});
