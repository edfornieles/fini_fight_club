import { describe, expect, it } from "vitest";
import { bubbles } from "../lib/bubbles";
import { settleIn, newcomer } from "../state/householdStore";
import { award, awardRace, readJournal, type RaceLog } from "../state/dojoStore";
import { dramaWords, sideOf, unseen, type Episode } from "../world/drama";
import { feelingFor, newcomerWords } from "../world/household";
import { saysOn, type Happening } from "../world/reactions";
import { VOICES, type VoiceId } from "../world/voices";
import { rivalWords } from "./budLife";
import { firstWords, type Lately } from "./firstWords";
import { afterRace, rivalOf } from "./rivals";
import { roster } from "./run/roster";
import { newDojoRun, stepDojo } from "./dojo";
// @ts-expect-error plain JavaScript, as the server runs it
import { systemPrompt } from "../../api/_lib/prompt.js";

const DAY = 864e5, now = Date.parse("2026-12-28T20:00Z"), ME = 1207, PIP = 1083;
const nameOf = (id: number) => roster.find((f) => f.tokenId === id)?.name ?? "?";
const race = (o: Partial<RaceLog>): RaceLog => ({ at: now, fini: ME, track: "cove", cup: 0, place: 2, time: 60, ...o });

describe("a rival", () => {
  it("is whoever finished just ahead, until you've beaten it as often", () => {
    let r = afterRace({}, ME, [PIP, ME, 121], now, "cove");
    r = afterRace(r, ME, [121, PIP, ME], now + 1, "wood");
    expect(rivalOf(r, ME, now)).toMatchObject({ id: PIP, lost: 2, won: 0, settled: false, on: "wood" });
    r = afterRace(r, ME, [ME, PIP, 121], now + 2, "cove");
    expect(rivalOf(r, ME, now)).toMatchObject({ id: PIP, won: 1, settled: false });
    r = afterRace(r, ME, [ME, PIP, 121], now + 3, "cove");
    expect(rivalOf(r, ME, now)).toMatchObject({ settled: true });
    expect(rivalOf(r, ME, now + 40 * DAY)).toBeNull();
    expect(rivalOf(undefined, ME, now)).toBeNull();
  });
  it("is written down with the race, and told with only the real score", () => {
    const j = awardRace(readJournal("nobody"), race({}), [PIP, ME, 121]);
    expect(j.races[0].by).toBe(PIP);
    const words = rivalWords(rivalOf(j.rivals, ME, now + DAY), nameOf(PIP), true, now + DAY);
    expect(words).toContain(`${nameOf(PIP)} has beaten you once, and you've beaten ${nameOf(PIP)} never. The last time was yesterday, in a race on`);
    expect(words).toContain("lives with you");
  });
  it("comes out of a lost battle, and out of a won one only if there was a score to settle", () => {
    let lost = false, won = false;
    for (let seed = 1; seed < 60 && !(lost && won); seed++) {
      const camp = newDojoRun(seed, [ME, 1179, 2078]), run = stepDojo(stepDojo(camp, { type: "pack", bag: [] }), { type: "fight" });
      if (!run?.battle) continue;
      const j = award(readJournal("nobody"), run), them = run.battle.frames[0].them.map((u) => u.tokenId);
      if (run.battle.outcome === "them") { lost = true; for (const id of [ME, 1179, 2078]) { expect(them).toContain(j.history[0].by![id]); expect(j.rivals![id][j.history[0].by![id]].lost).toBe(1); } }
      if (run.battle.outcome === "you") { won = true; expect(j.rivals).toEqual({}); expect(them).toContain(j.history[0].by![ME]); }
    }
    expect(lost && won).toBe(true);
  });
});

describe("someone new", () => {
  it("is noticed however they came, but not the first pack, or an account being joined up", () => {
    const first = settleIn(null, [1, 2, 3], now);
    expect(newcomer(first, 1, now)).toBeNull();
    const more = settleIn(first, [1, 2, 3, 4], now);
    expect(newcomer(more, 1, now + DAY)).toEqual({ id: 4, at: now });
    expect(newcomer(more, 4, now + DAY)).toBeNull();
    // Of a whole pack, the best friend it already had.
    expect(newcomer(settleIn({ [ME]: 0 }, [ME, 1039, 1034, 1], now), ME, now)?.id).toBe(1);
    expect(newcomer(more, 1, now + 11 * DAY)).toBeNull();
    expect(newcomer(settleIn(first, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], now), 1, now)).toBeNull();
    expect(settleIn(more, [2, 3, 4], now)[1]).toBeUndefined();
  });
  it("is minded or liked, always the same way, and it wears off", () => {
    const feels = roster.slice(0, 300).map((f) => feelingFor(ME, f.tokenId));
    expect(feels.filter((x) => x === "jealous").length).toBeGreaterThan(120);
    expect(feels.filter((x) => x === "fond").length).toBeGreaterThan(80);
    expect(feelingFor(ME, 1)).toBe("fond"); // its best friend
    const jealous = roster.find((f) => feelingFor(ME, f.tokenId) === "jealous")!.tokenId;
    expect(newcomerWords(ME, jealous, "Bo", now, now)).toMatch(/came to live with you all today\..*terrible liar/);
    expect(newcomerWords(ME, jealous, "Bo", now - 5 * DAY, now)).toMatch(/5 days ago.*wearing off/);
  });
});

describe("the first thing it says", () => {
  const quiet: Lately = { tokenId: ME, voice: "diva", nth: 0, since: now - DAY, nameOf, history: [], races: [], rival: null, newcomer: null, episode: null };
  it("is about the latest thing that happened, once", () => {
    const lost = { ...quiet, races: [race({ by: PIP })] };
    expect(firstWords(lost)).toEqual({ words: saysOn("lost", "diva", nameOf(PIP)), news: true });
    expect(firstWords({ ...lost, newcomer: { id: 4, at: now + 1 } })!.words).not.toContain(nameOf(PIP));
    expect(firstWords({ ...lost, since: now })).toBeNull();
    expect(firstWords({ ...quiet, races: [race({})] })).toBeNull(); // saved before anyone wrote down who
  });
  it("comes back to an unsettled score every third time", () => {
    const rival = { id: PIP, lost: 2, won: 0, at: now - 3 * DAY, on: "cove" as const, settled: false };
    expect([0, 1, 2, 3, 4].map((nth) => !!firstWords({ ...quiet, nth, rival }))).toEqual([false, true, false, false, true]);
    expect(firstWords({ ...quiet, nth: 1, rival: { ...rival, settled: true } })).toBeNull();
  });
  it("is short, in 31 different ways, for the longest name there is", () => {
    const what: Happening[] = ["lost", "won", "still", "jealous", "fond", "episode"], all = new Set<string>();
    const long = roster.map((f) => f.name).sort((a, b) => b.length - a.length)[0];
    for (const v of Object.keys(VOICES) as VoiceId[]) for (const w of what) {
      const line = saysOn(w, v, long);
      all.add(line);
      expect(line, v).not.toContain("{");
      expect(line.length, line).toBeLessThan(125);
      expect(bubbles(line).length, line).toBeLessThan(5);
      expect(line, v).not.toMatch(/—|\bhe\b|\bshe\b/);
      if (w !== "episode") expect(line, v).toContain(long);
    }
    expect(all.size).toBe(31 * what.length);
  });
});

describe("the dramas", () => {
  const e = (n: number, out: string): Episode => ({ id: `t${n}`, series: "Test", n, title: `Part ${n}`, out, watch: "/", cast: [1029, 1083, 1], teaser: `Teaser ${n}.`, happened: `ENDING${n}.`, sides: [[1029, "a good reason"], [1083, "another"]], noticed: ["a hat"], open: "who did it", noKin: [1] });
  const all = [e(1, "2026-12-20T18:00Z"), e(2, "2026-12-28T18:00Z"), e(3, "2027-01-05T18:00Z")];
  it("never tell the chat anything about one they haven't seen", () => {
    for (const seen of [[], ["t1"]]) {
      const p = systemPrompt({ name: "Pip", drama: dramaWords(ME, seen, now, nameOf, all) });
      expect(p).toContain("Teaser 2.");
      expect(p).not.toContain("ENDING2");
      expect(p.includes("ENDING1")).toBe(seen.includes("t1"));
    }
    expect(dramaWords(ME, ["t1", "t2"], now, nameOf, all).join()).not.toMatch(/part 3|ENDING3/i);
  });
  it("have a new one only once, and only while it's news", () => {
    expect(unseen(now, ["t1"], all)?.id).toBe("t2");
    expect(unseen(now, ["t2"], all)).toBeNull();
    expect(unseen(now + 6 * DAY, [], all)?.id).toBe("t2");
    expect(unseen(now, [], [])).toBeNull();
    expect(systemPrompt({ name: "Pip", drama: [] })).not.toContain("DRAMA");
  });
  it("split everyone into two sides, and keep each one on its own", () => {
    const on = roster.filter((f) => sideOf(f.tokenId, all[0])[0] === 1029).length;
    expect(on).toBeGreaterThan(350);
    expect(on).toBeLessThan(690);
    expect(sideOf(1083, all[0])[0]).toBe(1083);
    for (const f of roster) expect(sideOf(f.tokenId, all[0])[0]).toBe(sideOf(f.tokenId, all[1])[0]);
    expect(dramaWords(1083, ["t1", "t2"], now, nameOf, all)[0]).toContain("You're in this one yourself");
  });
});
