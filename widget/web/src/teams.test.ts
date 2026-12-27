import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FACTS, SPORTS } from "../../../src/components/three/football/sports";
import type { Suggestion } from "./native";
import { GAMES, inSport } from "./pretend";
import { ours, settle, withOthers } from "./teams";

const found = (label: string, sport: Suggestion["sport"], value: string): Suggestion => ({ value, label, sport, detail: "League", colours: "#111111,#ffffff" });

describe("finding a team", () => {
  it("offers ours at once, and TheSportsDB's others after them", () => {
    const mine = ours("rangers");
    expect(mine.map((m) => m.label)).toEqual(expect.arrayContaining(["Rangers", "New York Rangers", "Texas Rangers"]));
    const all = withOthers(ours("lakers"), [found("Los Angeles Lakers", "basketball", "1"), found("Lakers Village", "soccer", "2")]);
    expect(all.map((a) => a.label)).toEqual(["Los Angeles Lakers", "Lakers Village"]);
  });
  it("finds the number of the right one: same name, same sport", async () => {
    const asked: string[] = [], db = async (q: string) => { asked.push(q); return [found("Alabama", "gridiron", "1"), found("Alabama", "basketball", "2")]; };
    expect(await settle(ours("alabama").find((s) => s.sport === "basketball")!, db)).toMatchObject({ value: "2", label: "Alabama Crimson Tide", sport: "basketball" });
    expect(asked).toEqual(["Alabama"]);
  });
  it("tries its other names, then says so", async () => {
    const psg = ours("paris sg")[0];
    expect((await settle(psg, async (q) => (q === "Paris Saint-Germain" ? [found("Paris Saint-Germain", "soccer", "9")] : [])))?.value).toBe("9");
    expect(await settle(psg, async () => [found("Paris FC Reserves", "soccer", "3")])).toBeNull();
  });
});

describe("the sports", () => {
  it("have the same numbers and words on the phone", () => {
    const java = readFileSync(new URL("../../android/app/src/main/java/boo/fini/widget/Sources.java", import.meta.url), "utf8");
    for (const s of SPORTS) {
      const f = FACTS[s], m = new RegExp(`${s}\\("([^"]+)", (\\d+), (\\d+), "([^"]+)", "([^"]+)"\\)`).exec(java)!;
      expect([m[1], +m[2], +m[3], m[4].toUpperCase(), m[5]], s).toEqual([f.db, f.big, f.long * 60, f.over, f.begins]);
    }
  });
  it("each have scores that fit the day", () => {
    for (const s of SPORTS) for (const n of Object.values(GAMES)) {
      const g = inSport(n, s).game!, by = g.score ? g.score[0] - g.score[1] : null;
      if (by === null) continue;
      expect(g.kind, `${s} ${g.score}`).toBe(by >= FACTS[s].big ? "bigwin" : by > 0 ? "win" : by === 0 ? "draw" : by > -FACTS[s].big ? "loss" : "bigloss");
      expect(inSport(n, s).headline).toContain(g.score!.join("-"));
    }
  });
});
