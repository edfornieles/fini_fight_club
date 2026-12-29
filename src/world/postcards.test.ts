import { describe, expect, it } from "vitest";
import type { MoodReading } from "../lib/moodSources";
import type { WeatherKind } from "../lib/weather";
import { canPlace, happening, mayMake, MOMENTS, type Postcard, inviteOf, lifeIn, postcardPath, readPostcard } from "./postcards";
import { ALL_INVITES, ALL_WORDS, INVITE_LONGEST, LONGEST } from "./postcardWords";

const card: Postcard = { fini: 1207, moment: "soaked", date: "2026-12-28", part: "day" };
const back = (path: string) => { const [p, h = ""] = path.split("#"); return readPostcard(p.replace("/postcard/", ""), h && "#" + h); };
const sky = (weather: WeatherKind, before: WeatherKind[] = [], more: Partial<MoodReading> = {}, tempC = 12) =>
  happening({ sourceId: "weather", weather, tempC, game: null, reading: { mood: "neutral", headline: "", diary: [weather, ...before].map((w) => ({ when: "", emoji: "", text: "", mood: "neutral" as const, weather: w })), ...more } });

describe("postcards", () => {
  it("come back out of their link as they went in", () => {
    const whole: Postcard = { ...card, name: "Zoë & Co", place: "Manchester" };
    expect(back(postcardPath(whole))).toEqual(whole);
    const game: Postcard = { fini: 1145, moment: "win", date: "2026-02-28", part: "evening", name: "Zip", match: { sport: "soccer", us: "Arsenal", foe: "Everton", score: [4, 0] } };
    expect(back(postcardPath(game))).toEqual(game);
  });
  it("never tell a server the place or the name", () => {
    expect(postcardPath({ ...card, name: "Floss", place: "Manchester" }).split("#")[0]).toBe("/postcard/1207-soaked-20261228-day");
  });
  it("only name a place on weather", () => {
    expect(canPlace("win")).toBe(false);
    expect(postcardPath({ ...card, moment: "moon", place: "Leeds" })).not.toContain("Leeds");
  });
  it("don't carry a stranger's words", () => {
    const say = (o: object) => readPostcard("1207-win-20261228-day", "#" + encodeURIComponent(JSON.stringify(o)));
    expect(say({ n: "www.bad.com", m: ["soccer", "You smell", "Everton", 4, 0] })).toEqual({ ...card, moment: "win", name: undefined });
    expect(say({ m: ["soccer", "Arsenal", "Everton", 0, 4] })?.match).toBeUndefined(); // that isn't a win
    expect(readPostcard("1207-soaked-20261228-day", "#%%%")).toEqual(card);
    for (const bad of ["1207-soaked-20261345-day", "1207-murder-20261228-day", "1207-soaked-20261228-teatime", "<b>"]) expect(readPostcard(bad, "")).toBeNull();
  });
  it("are for things out of the ordinary", () => {
    expect(sky("rain", ["clear", "rain", "rain"])).toBeNull();
    expect(sky("rain", ["drizzle", "rain", "rain"])).toBe("soaked");
    expect(sky("downpour")).toBe("soaked");
    expect(sky("clear", ["rain", "rain", "rain"])).toBe("sun");
    for (const dull of ["clear", "partly", "grey", "fog", "drizzle", "frost", "clear-night"] as const) expect(sky(dull)).toBeNull();
  });
  it("are never made of weather that hurts people, or an earthquake", () => {
    expect(sky("storm", [], { gust: 95 })).toBeNull();
    expect(sky("hot", [], {}, 41)).toBeNull();
    expect(happening({ sourceId: "ground", weather: null, tempC: null, game: null, reading: { mood: "sad", headline: "", kind: "grave" } })).toBeNull();
    expect(happening({ sourceId: "bigday", weather: null, tempC: null, game: null, reading: { mood: "happy", headline: "", kind: "today" } })).toBeNull();
  });
  it("are rare: a week apart, and four weeks for the same thing", () => {
    expect(mayMake([], 1207, "soaked", "2026-12-28")).toBe(true);
    expect(mayMake([card], 1145, "win", "2027-01-03")).toBe(false);
    expect(mayMake([card], 1145, "win", "2027-01-04")).toBe(true);
    expect(mayMake([card], 1207, "soaked", "2027-01-20")).toBe(false);
    expect(mayMake([card], 1207, "soaked", "2027-01-25")).toBe(true);
  });
  it("have a line of its own for each voice and each moment, short enough to fit", () => {
    expect(new Set(ALL_WORDS).size).toBe(31 * MOMENTS.length);
    expect(ALL_WORDS.filter((w) => w.length > LONGEST)).toEqual([]);
  });
  it("can ask a friend to help, in 31 ways, and that is never an earned card or a page of its own", () => {
    expect(new Set(ALL_INVITES).size).toBe(31);
    expect(ALL_INVITES.filter((w) => w.length > INVITE_LONGEST)).toEqual([]);
    expect(lifeIn(inviteOf(1207)).pose).toBe("fewsteps");
    expect(MOMENTS).not.toContain("invite");
    expect(readPostcard("1207-invite-20260621-golden", "")).toBeNull();
  });
});
