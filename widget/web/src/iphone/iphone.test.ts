import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Config, Done, Reading } from "../native";
import { feed, pat } from "./care";
import { colours, covered, felt, read, search, steamPath, windy } from "./sources";
import { paint } from "./paint";
import { lookAt, plan, type State } from "./plan";

// The same questions as SourcesTest.java, CareTest.java and TripsTest.java, with the same answers.
let web: Record<string, string> = {}, now = new Date(2026, 11, 27, 12, 0);
const get = async (url: string) => { const k = Object.keys(web).find((x) => url.includes(x)); if (!k) throw new Error("no page"); return web[k]; };
const ask = (source: string, config: Config = {}, phone = { battery: 100, charging: false }) => read(get, phone, now, source, config);
const at = (...a: [number, number, number, number?, number?]) => { now = new Date(a[0], a[1] - 1, a[2], a[3] ?? 12, a[4] ?? 0); };
const fresh = () => { web = {}; at(2026, 12, 27); };
const weather = (code: number, temp: number, more = "") => `{"timezone":"UTC","current":{"temperature_2m":${temp},"weather_code":${code}${more}},"daily":{"weather_code":[${code},61],"temperature_2m_max":[9.4,7.6]}}`;

describe("readings", () => {
  it("reads the weather", async () => {
    fresh();
    web["api.open-meteo.com"] = weather(0, 18.4);
    const r = await ask("weather", { value: "53.8,-1.55", label: "Leeds" });
    expect(r).toMatchObject({ headline: "Clear, 18°C", detail: "Tomorrow: rain, 8°C", mood: "happy", sky: "clear", subject: "Leeds" });
    web["api.open-meteo.com"] = weather(0, -4);
    expect((await ask("weather", { value: "1,2" })).pose).toBe("cold");
    expect(felt("clear", 31, true)).toBe("clear");
    expect(windy("cloud", 20, 65)).toBe("wind");
  });
  it("lets a real warning take over", async () => {
    fresh();
    const t = (s: number) => new Date(now.getTime() + s * 1000).toISOString(), alert = (event: string, severity: string, messageType: string, onset: string, ends: string | null) => ({ properties: { status: "Actual", messageType, event, severity, onset, ends, expires: "2026-12-28T06:00:00Z" } });
    web["api.open-meteo.com"] = weather(95, 21);
    web["api.weather.gov"] = JSON.stringify({ features: [alert("Severe Thunderstorm Warning", "Severe", "Alert", t(-600), t(1800)), alert("Tornado Warning", "Extreme", "Alert", t(-600), t(1800))] });
    const norman = { value: "35.22,-97.44", label: "Norman" }, r = await ask("weather", norman);
    expect(r).toMatchObject({ headline: "Tornado warning", sky: "tornado", warn: true });
    expect(r.detail).toMatch(/^Until \d\d:\d\d\. Follow the National Weather Service/);
    web["api.weather.gov"] = JSON.stringify({ features: [alert("Tornado Warning", "Extreme", "Cancel", t(-600), t(1800)), alert("Tornado Watch", "Extreme", "Alert", t(-600), t(1800)), alert("Blizzard Warning", "Extreme", "Alert", t(7200), null)] });
    expect((await ask("weather", norman)).warn).toBe(false);
    web["api.weather.gov"] = "not json";
    expect((await ask("weather", norman)).headline).toBe("Stormy, 21°C");
    expect(covered(53.8, -1.55)).toBe(false);
    web["api.open-meteo.com"] = weather(3, 9, ',"wind_gusts_10m":104.4');
    expect(await ask("weather", { value: "53.8,-1.55", label: "Leeds" })).toMatchObject({ headline: "Very strong wind", warn: true, sky: "wind", detail: "Gusts of 104 km/h. Check your local weather warnings." });
  });
  const game = (home: string, away: string, hs: number | null, as: number | null, dateEvent: string, more = {}) => ({ idHomeTeam: String(home.length), idAwayTeam: String(away.length), strHomeTeam: home, strAwayTeam: away, intHomeScore: hs === null ? null : String(hs), intAwayScore: as === null ? null : String(as), dateEvent, ...more });
  const timed = (home: string, away: string, hs: number | null, as: number | null, kick: Date, strStatus: string) => game(home, away, hs, as, kick.toISOString().slice(0, 10), { idEvent: home + away + kick, strStatus, strTimestamp: kick.toISOString().slice(0, 19) });
  const games = (last: object[] | null, next?: object[] | null) => { web.eventslast = JSON.stringify({ results: last }); if (next === undefined) delete web.eventsnext; else web.eventsnext = JSON.stringify({ events: next }); };
  const arsenal = (more: Config = {}) => ask("football", { value: "7", label: "Arsenal", ...more });
  it("follows a team", async () => {
    fresh();
    games([game("Chelsea FC", "Arsenal", 1, 2, "2026-12-26")], [game("Brighton &amp; Hove", "Arsenal", null, null, "2026-12-30")]);
    expect(await arsenal()).toMatchObject({ headline: "Beat Chelsea FC 2-1", detail: "Next: Brighton & Hove, Wed 30 Dec", mood: "happy" });
    games([game("Arsenal", "Chelsea FC", 0, 4, "2026-12-20")]);
    expect(await arsenal()).toMatchObject({ headline: "Lost to Chelsea FC 0-4", mood: "calm" });
    games(null, null);
    expect(await arsenal()).toMatchObject({ headline: "No games just now", problem: "" });
  });
  it("follows a match day from breakfast to full time", async () => {
    fresh();
    const kick = new Date(2026, 11, 27, 15), past = game("Arsenal", "Chelsea FC", 0, 4, "2026-12-26");
    games([past], [timed("Fulham", "Arsenal", null, null, kick, "NS"), game("Arsenal", "Leeds", null, null, "2026-12-30")]);
    let r = await arsenal();
    expect(r).toMatchObject({ pose: "matchday", headline: "Fulham today", detail: "Kick-off 15:00", game: { kick: kick.getTime(), home: false } });
    now = new Date(kick.getTime() + 50 * 60_000);
    games([past], [timed("Fulham", "Arsenal", 1, 0, kick, "2H")]);
    expect(await arsenal()).toMatchObject({ pose: "playing", game: { score: null } });
    now = new Date(kick.getTime() + 125 * 60_000);
    games([past], [timed("Fulham", "Arsenal", null, null, kick, "NS")]);
    expect(await arsenal()).toMatchObject({ pose: "match", headline: "Full time" });
    games([timed("Fulham", "Arsenal", 1, 1, kick, "FT"), past], [timed("Fulham", "Arsenal", null, null, kick, "NS")]);
    r = await arsenal();
    expect(r).toMatchObject({ pose: "draw", headline: "Drew with Fulham 1-1", game: { kind: "draw", score: [1, 1], form: "LD" } });
    games(null, [timed("Fulham", "Arsenal", null, null, new Date(now.getTime() - 1_800_000), "PST"), game("Arsenal", "Leeds", null, null, "2026-12-30")]);
    expect((await arsenal()).headline).toBe("Next: Leeds");
  });
  it("knows a quiet week from a summer, and each sport's own words", async () => {
    fresh();
    games([game("Arsenal", "Chelsea FC", 0, 3, "2026-12-20")], [game("Arsenal", "Leeds", null, null, "2026-12-31")]);
    expect(await arsenal()).toMatchObject({ pose: "match", game: { foe: "Leeds", sleeps: 4 } });
    at(2027, 6, 20);
    games([game("Arsenal", "Chelsea FC", 0, 3, "2026-12-20")], [game("Arsenal", "Leeds", null, null, "2027-08-14")]);
    expect(await arsenal()).toMatchObject({ pose: "rest", headline: "Next: Leeds" });
    fresh();
    games([game("Arsenal", "Eagles FC", 20, 10, "2026-12-26"), game("Somebody", "Else entirely", 1, 0, "2026-12-27")], null);
    expect((await arsenal({ sport: "gridiron" })).pose).toBe("win");
    expect((await arsenal({ sport: "hockey" })).say).toBe("20 goals! I've lost my voice!");
    expect((await arsenal({ sport: "baseball" })).say).toBe("By 10! I've lost my voice!");
    const kick = new Date(2026, 11, 27, 18);
    games(null, [timed("Fulham", "Arsenal", null, null, kick, "NS")]);
    now = new Date(kick.getTime() + 170 * 60_000);
    expect((await arsenal({ sport: "basketball" })).headline).toBe("Final");
    games(null, [game("Fulham", "Arsenal", null, null, "2026-12-29", { strTimestamp: "2026-12-29T00:00:00", dateEventLocal: "2026-12-28", strTimeLocal: "19:00:00" })]);
    expect((await arsenal({ sport: "basketball" })).game!.kick).toBe(Date.parse("2026-12-29T00:00:00Z"));
    expect(colours("#132257,#101f50")).toEqual(["#132257", "#ffffff"]);
    expect(colours("#ffffff,")).toEqual(["#ffffff", "#33415c"]);
  });
  const chart = (currency: string, price: number, close: (number | null)[], day?: string, ahead = 0) => JSON.stringify({ chart: { result: [{ meta: { currency, regularMarketPrice: price, chartPreviousClose: 1, ...(day ? { regularMarketTime: Date.parse(`${day}Z`) / 1000 - ahead * 3600, gmtoffset: ahead * 3600 } : {}) }, indicators: { quote: [{ close }] } }] } });
  it("grows a garden from prices", async () => {
    fresh();
    const apple = () => ask("company", { value: "AAPL", label: "Apple Inc." });
    web["chart/AAPL"] = chart("USD", 206, [190, null, 200, 206]);
    expect(await apple()).toMatchObject({ subject: "Apple", headline: "Up 3.0% today", detail: "$206.00 a share", series: [190, 200, 206] });
    for (const [pose, ...v] of [["bigup", 100, 101, 105], ["up", 100, 101, 102], ["level", 100, 101, 101.1], ["down", 100, 101, 100], ["bigdown", 100, 101, 96], ["rebound", 110, 108, 106, 104, 105], ["swing", 100, 104, 99, 103, 98, 102, 100]] as [string, ...number[]][]) {
      web["chart/AAPL"] = chart("USD", v[v.length - 1], v);
      expect((await apple()).pose).toBe(pose);
    }
    web["chart/AAPL"] = chart("USD", 206, [200, 206], "2026-12-24T13:00:00", -5);
    expect(await apple()).toMatchObject({ headline: "Up 3.0% on Thursday", pose: "shut", mood: "calm" });
    web["chart/TSCO.L"] = chart("GBp", 380, [400, 380]);
    expect(await ask("company", { value: "TSCO.L", label: "Tesco PLC" })).toMatchObject({ detail: "£3.80 a share", headline: "Down 5.0% today" });
  });
  it("adds investments up in one currency", async () => {
    fresh();
    Object.assign(web, { "chart/TSCO.L": chart("GBp", 400, [400, 400]), "chart/AAPL": chart("USD", 220, [200, 220]), "chart/USDGBP": chart("GBP", 0.5, [0.5, 0.5]) });
    const c = { holdings: [{ value: "TSCO.L", label: "Tesco PLC", shares: 25 }, { value: "AAPL", label: "Apple Inc.", shares: 1 }] }, r = await ask("investments", c);
    expect(r).toMatchObject({ headline: "Up 5.0% today", detail: "Biggest move: Apple, up 10.0%" });
    expect(r.series[1]).toBeCloseTo(210);
    delete web["chart/AAPL"];
    expect((await ask("investments", c)).detail).toBe("Couldn't check 1 of 2");
    fresh();
    at(2026, 12, 23, 10);
    Object.assign(web, { "chart/TSCO.L": chart("GBP", 101, [100, 101], "2026-12-23T10:00:00"), "chart/VOD.L": chart("GBP", 200, [100, 200], "2026-12-22T16:00:00") });
    const two = { holdings: [{ value: "TSCO.L", label: "Tesco PLC", shares: 2 }, { value: "VOD.L", label: "Vodafone", shares: 1 }] };
    expect(await ask("investments", two)).toMatchObject({ headline: "Up 0.5% today", detail: "Biggest move: Tesco, up 1.0%" });
    at(2026, 12, 27, 10);
    expect(await ask("investments", two)).toMatchObject({ headline: "Up 0.5% on Wednesday", pose: "shut" });
  });
  it("offers only shares and funds, and only sports with a ground", async () => {
    fresh();
    web["finance/search"] = JSON.stringify({ quotes: [{ symbol: "BTC-USD", quoteType: "CRYPTOCURRENCY" }, { symbol: "AAPL", shortname: "Apple Inc.", quoteType: "EQUITY" }, { symbol: "BTCC-B.TO", shortname: "Purpose Bitcoin ETF", quoteType: "ETF" }, { symbol: "VUSA.L", quoteType: "ETF" }] });
    expect(await search(get, "company", "a stock")).toHaveLength(1);
    expect(await search(get, "investments", "a stock")).toHaveLength(2);
    web.searchteams = JSON.stringify({ teams: [{ idTeam: "7", strSport: "Ice Hockey", strTeam: "New York Rangers" }, { idTeam: "8", strSport: "Rugby", strTeam: "Rangers" }] });
    expect(await search(get, "football", "rangers")).toMatchObject([{ sport: "hockey", value: "7" }]);
  });
  it("reads Steam and chess", async () => {
    fresh();
    const steam = (playing: string) => `<profile><steamID><![CDATA[Ed & Fini]]></steamID><privacyState>public</privacyState>${playing}<mostPlayedGames><mostPlayedGame><gameName><![CDATA[Hades]]></gameName><hoursPlayed>7.5</hoursPlayed><hoursOnRecord>1,204</hoursOnRecord><statsLink><![CDATA[http://steamcommunity.com/id/ed/stats/Hades]]></statsLink></mostPlayedGame><mostPlayedGame><gameName><![CDATA[Tetris]]></gameName><hoursPlayed>2.0</hoursPlayed></mostPlayedGame></mostPlayedGames></profile>`;
    web["stats/Hades"] = '<playerstats><achievement closed="1"></achievement><achievement closed="0"></achievement><achievement closed="1"></achievement></playerstats>';
    web["steamcommunity.com/id/ed/"] = steam("");
    expect(await ask("steam", { value: "ed" })).toMatchObject({ subject: "Ed & Fini", headline: "10 hours in two weeks", detail: "Hades: 2 of 3 achievements" });
    web["steamcommunity.com/id/ed/"] = steam("<inGameInfo><gameName><![CDATA[Portal]]></gameName></inGameInfo>");
    expect((await ask("steam", { value: "ed" })).headline).toBe("Playing Portal now");
    expect(steamPath(" https://steamcommunity.com/id/ed/ ")).toBe("id/ed");
    expect(steamPath("76561198000000000")).toBe("profiles/76561198000000000");
    const g = (time_class: string, result: string, rating: number) => ({ time_class, end_time: now.getTime() / 1000 - 86400, white: { username: "Ed", result, rating }, black: { username: "b", result: "x", rating: 1 } });
    Object.assign(web, { "/games/archives": '{"archives":["https://api.chess.com/month"]}', "/month": JSON.stringify({ games: [g("blitz", "win", 800), g("rapid", "win", 900), g("rapid", "timeout", 895), g("rapid", "win", 903)] }) });
    expect(await ask("chess", { value: "ed" })).toMatchObject({ headline: "Won 2, lost 1", detail: "Rapid rating 903", mood: "happy" });
  });
  it("counts sleeps, and is never sad about the internet", async () => {
    fresh();
    expect((await ask("countdown", { value: "2026-12-28", label: "Holiday" })).headline).toBe("1 sleep to go");
    expect((await ask("countdown", { value: "soon" })).problem).toBeTruthy();
    expect((await ask("battery", {}, { battery: 8, charging: false })).mood).toBe("poorly");
    for (const s of ["weather", "football", "company", "steam", "chess"]) expect(await ask(s, { value: "1,2", label: "x" })).toMatchObject({ mood: "calm", headline: "Couldn't check just now" });
  });
  it("says what the Android widget says", () => {
    const java = readFileSync(new URL("../../../android/app/src/main/java/boo/fini/widget/Sources.java", import.meta.url), "utf8"), ours = readFileSync(new URL("./sources.ts", import.meta.url), "utf8");
    for (const [, line] of java.matchAll(/r\.say = "((?:[^"\\]|\\.)+)";/g)) expect(ours, line).toContain(line);
  });
});

describe("care on the home screen", () => {
  const NOON = 1798372800000, NEXT = NOON + 86_400_000;
  it("eats what it loves, then whatever there is most of, three times a day", () => {
    const larder = { day: "2026-12-27", treats: { berry: 3, acorn: 1, honey: 1 }, loves: { 7: "honey" }, fed: {} };
    let done: Done[] = [];
    const eat = (fini: number, at = NOON) => { const r = feed(larder, done, fini, at); done = r.done; return r.ate; };
    expect([eat(7), eat(7), eat(7), eat(7), eat(8), eat(8), eat(8)]).toEqual(["honey", "berry", "berry", null, "berry", "acorn", ""]);
    expect(done).toHaveLength(5);
    expect(feed({ day: "2026-12-27", treats: { berry: 9 }, fed: { 7: 3 } }, [], 7, NOON).ate).toBe(null);
    expect(feed({ day: "2026-12-27", treats: { berry: 9 }, fed: { 7: 3 } }, [], 7, NEXT).ate).toBe("berry");
  });
  it("keeps a few pats", () => {
    let done: Done[] = [];
    for (let i = 0; i < 20; i++) done = pat(done, 7, NOON);
    expect(done).toHaveLength(3);
    expect(pat(done, 7, NEXT)).toHaveLength(4);
  });
});

describe("the plan for the next hours", () => {
  const TWO = { value: "53.8,-1.5", label: "Leeds", towns: [{ value: "53.8,-1.5", label: "Leeds" }, { value: "35.7,139.7", label: "Tokyo" }] };
  const state: State = { finis: [7, 8], favourite: 7, called: { 7: "Pip", 8: "Mo" }, links: { 7: { source: "weather", config: TWO } }, met: 0, out: ["pond"] };
  const rain = { mood: "happy", pose: "rain", subject: "Leeds", headline: "Raining, 9°C", detail: "", say: "Rain!", sky: "rain", ahead: 0, series: [], at: 0, problem: "" } as Reading;
  it("goes to bed without being asked", async () => {
    const { entries, again } = await plan(state, 7, "", rain, new Date("2026-12-27T21:00:00Z"));
    const bed = entries.find((e) => e.look.pose === "asleep")!;
    expect(new Date(bed.at).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(entries[0].look).toMatchObject({ pose: "rain", scene: "meadow-rain", air: "rain", phase: "night", title: "Pip · Leeds", travels: true });
    expect(again).toBe(Date.parse("2026-12-27T21:30:00Z"));
    expect(entries.length).toBeLessThan(8);
  });
  it("never sleeps through a warning", () => {
    expect(lookAt(state, 7, "", { ...rain, warn: true, pose: "storm", sky: "storm" }, new Date("2026-12-28T02:00:00Z")).pose).toBe("storm");
  });
  it("keeps the time of the town it is looking at", () => {
    expect(lookAt(state, 7, "35.7,139.7", null, new Date("2026-12-27T23:30:00Z"))).toMatchObject({ title: "Pip · Tokyo", phase: "day", town: "35.7,139.7" });
  });
  it("tells the time by itself", async () => {
    const { entries } = await plan({ finis: [8], favourite: 8 }, 8, "", null, new Date(2026, 5, 1, 10, 0));
    expect(entries.map((e) => e.look.headline)).toContain("Having a look");
    const day = await read(get, { battery: 100, charging: false }, new Date(2026, 5, 1, 10, 0), "daylight", {});
    expect((await plan({ finis: [8], favourite: 8 }, 8, "", day, new Date(2026, 5, 1, 10, 0))).entries.map((e) => e.look.headline)).toEqual(expect.arrayContaining(["Good morning", "Good afternoon", "Good evening"]));
  });
  it("asks for the pack first", () => { expect(lookAt({}, 0, "", null, new Date()).headline).toBe("Tap to open your pack"); });
  it("only draws pictures that exist", () => {
    const has = (n: string) => existsSync(new URL(`../../public/worlds/${n}.webp`, import.meta.url));
    for (const source of ["weather", "football", "company", "steam", "countdown"]) for (const sky of ["rain", "snow", "frost", "tornado"]) for (const pose of ["up", "shut", "win", "bigloss", "playing"]) for (const t of ["2026-12-27T12:00:00Z", "2026-12-27T16:20:00Z", "2026-12-27T23:30:00Z"]) {
      const l = lookAt({ ...state, links: { 7: { source, config: TWO } } }, 7, "", { ...rain, sky, pose, series: [1, 3, 2, 5, 4, 6, 3, 8, 9] }, new Date(t));
      for (const m of paint(l, 364, 382).far) if (m.do === "picture") expect(has(m.name) || (!!m.or && has(m.or)), m.name).toBe(true);
    }
  });
});
