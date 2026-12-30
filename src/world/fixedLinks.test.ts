import { beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, as Vercel runs it
import { days, group } from "../../api/chips.js";
import { chipsReading } from "../lib/moreSources";
import { moodLinkFor, useMoodLinks } from "../state/moodLinkStore";
import { edgeOf, edgeWords, forgetEdges, keepEdge } from "./edge";

const DAY = 864e5, NOW = Date.UTC(2026, 11, 29, 21), at = [7, 6, 5, 4, 1, 0].map((d) => NOW - d * DAY);
const up = [100, 101, 100, 101, 100, 104], fell = [100, 101, 100, 101, 100, 96];
const jen = (c: number[]) => chipsReading(c, at, false, false), ali = (c: number[]) => chipsReading(c, at, false, true);
beforeEach(() => { forgetEdges(); useMoodLinks.setState({ linksByToken: {} }); });

describe("the two who were born with a link", () => {
  it("can't be given another, or lose it, even by an old save", () => {
    for (const id of [11820, 11821]) {
      useMoodLinks.getState().setLink(id, { sourceId: "moon", config: {} });
      expect(useMoodLinks.getState().linksByToken).toEqual({});
      useMoodLinks.setState({ linksByToken: { [id]: { sourceId: "moon", config: {} } } });
      expect(moodLinkFor(id)!.sourceId).toBe("chips");
      useMoodLinks.getState().clearLink(id);
      expect(moodLinkFor(id)!.sourceId).toBe("chips");
    }
    useMoodLinks.getState().setLink(1077, { sourceId: "moon", config: {} });
    expect(moodLinkFor(1077)!.sourceId).toBe("moon");
  });
  it("feel the same day the opposite way", () => {
    expect([jen(up).mood, ali(up).mood, jen(fell).mood, ali(fell).mood]).toEqual(["happy", "sad", "sad", "happy"]);
    expect(jen(up).form).toBeGreaterThan(0.25);
    expect(ali(up).form!).toBeCloseTo(-jen(up).form!, 1);
    expect(ali(up).headline).toBe(jen(up).headline); // the news is the news
  });
  it("never say a number, a company or what to do", () => {
    for (const r of [jen(up), ali(up), jen(fell), ali(fell), chipsReading(up, at, true, true)]) expect(JSON.stringify([r.headline, r.now, r.diary!.map((d) => d.text)])).not.toMatch(/\d|%|buy|sell|SOXX/i);
  });
  it("say why in a game, each their own way", () => {
    keepEdge(11821, moodLinkFor(11821)!, jen(up)); keepEdge(11820, moodLinkFor(11820)!, ali(up));
    expect(edgeOf(11821)).toBeGreaterThan(0); expect(edgeOf(11820)).toBeLessThan(0);
    expect(edgeWords(11821)).toMatch(/Chip shares/); expect(edgeWords(11820)).toBe("Chips are up. I'm not sulking.");
  });
});
describe("api/chips", () => {
  const raw = { chart: { result: [{ timestamp: at.map((t) => t / 1000), indicators: { quote: [{ close: [250, null, 255, 260, 245, 250] }] } }] } };
  it("starts at 100, never a price, and rests after a long gap", () => {
    expect(group(days(raw), NOW)).toEqual({ closes: [100, 102, 104, 98, 100], at: [at[0], at[2], at[3], at[4], at[5]], shut: false });
    expect(group(days(raw), NOW + 6 * DAY).shut).toBe(true);
    expect(group(days({}), NOW)).toBeNull();
  });
});
