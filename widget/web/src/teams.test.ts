import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FACTS, SPORTS } from "../../../src/components/three/football/sports";
import type { Suggestion } from "./native";
import { GAMES, inSport } from "./pretend";
import { FOLLOWED, ours, withOthers } from "./teams";

const found = (label: string, sport: Suggestion["sport"], value: string): Suggestion => ({ value, label, sport, detail: "League", colours: "#111111,#ffffff" });

describe("finding a team", () => {
  it("offers ours at once, and SportScore's others after them", () => {
    const mine = ours("rangers");
    expect(mine.map((m) => m.label)).toEqual(["Rangers", "Queens Park Rangers"]); // New York's and Texas's have no scores we may show
    expect(ours("a").every((m) => FOLLOWED.includes(m.sport!))).toBe(true);
    const all = withOthers(ours("lakers"), [found("Los Angeles Lakers", "basketball", "1"), found("Lakers Village", "soccer", "2")]);
    expect(all.map((a) => a.label)).toEqual(["Los Angeles Lakers", "Lakers Village"]);
  });
  it("knows each one's own address, so Duke's basketball is never Duke's American football", () => {
    expect(ours("duke").map((d) => d.sport)).toEqual(["basketball"]);
    for (const d of ours("duke")) expect(d.value).toBe("duke-blue-devils");
  });
  it("has one for every team it offers", () => {
    expect(ours("brighton")[0].value).toMatch(/brighton/);
    for (const l of "abcdefghijklmnopqrstuvwxyz") for (const t of ours(l)) expect(t.value, t.label).toMatch(/^(?=.*[a-z])[a-z0-9-]+$/);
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
