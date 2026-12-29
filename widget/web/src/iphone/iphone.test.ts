import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { spellOf } from "../spell";
import type { Config, Done, Reading } from "../native";
import { feed, pat } from "./care";
import { count } from "./count";
import { ahead, codeOf, type Fetch, forecast, merge, skyFrom } from "./norway";
import { colours, covered, felt, look, type Net, read, search, steamPath, type Town, windy } from "./sources";
import { paint } from "./paint";
import { lookAt, plan, type State } from "./plan";

// The same questions as SourcesTest.java, CareTest.java and TripsTest.java, with the same answers.
let web: Record<string, string> = {}, now = new Date(2026, 11, 27, 12, 0);
const get = async (url: string) => { const k = Object.keys(web).find((x) => url.includes(x)); if (!k) throw new Error("no page"); return web[k]; };
const LEEDS: Town = { name: "Leeds", admin1: "England", country_code: "GB", country: "United Kingdom", latitude: 53.79, longitude: -1.55, population: 536280, feature_code: "" };
const net: Net = { get, sky: async () => { if (!web.sky) throw new Error("no sky"); return JSON.parse(web.sky); }, towns: (q, n) => ("leeds".startsWith(q.toLowerCase()) ? [LEEDS].slice(0, n) : []) };
const ask = (source: string, config: Config = {}, phone = { battery: 100, charging: false }) => read(net, phone, now, source, config);
const at = (...a: [number, number, number, number?, number?]) => { now = new Date(a[0], a[1] - 1, a[2], a[3] ?? 12, a[4] ?? 0); };
const fresh = () => { web = {}; at(2026, 12, 27); };
const weather = (code: number, temp: number, more = "") => `{"timezone":"UTC","current":{"temperature_2m":${temp},"weather_code":${code}${more}},"daily":{"weather_code":[${code},61],"temperature_2m_max":[9.4,7.6]}}`;

describe("readings", () => {
  it("reads the weather", async () => {
    fresh();
    web.sky = weather(0, 18.4);
    const r = await ask("weather", { value: "53.8,-1.55", label: "Leeds" });
    expect(r).toMatchObject({ headline: "Clear, 18°C", detail: "Tomorrow: rain, 8°C", mood: "happy", sky: "clear", subject: "Leeds" });
    web.sky = weather(0, -4);
    expect((await ask("weather", { value: "1,2" })).pose).toBe("cold");
    expect(felt("clear", 31, true)).toBe("clear");
    expect(windy("cloud", 20, 65)).toBe("wind");
  });
  it("lets a real warning take over", async () => {
    fresh();
    const t = (s: number) => new Date(now.getTime() + s * 1000).toISOString(), alert = (event: string, severity: string, messageType: string, onset: string, ends: string | null) => ({ properties: { status: "Actual", messageType, event, severity, onset, ends, expires: "2026-12-28T06:00:00Z" } });
    web.sky = weather(95, 21);
    web["api.weather.gov"] = JSON.stringify({ features: [alert("Severe Thunderstorm Warning", "Severe", "Alert", t(-600), t(1800)), alert("Tornado Warning", "Extreme", "Alert", t(-600), t(1800))] });
    const norman = { value: "35.22,-97.44", label: "Norman" }, r = await ask("weather", norman);
    expect(r).toMatchObject({ headline: "Tornado warning", sky: "tornado", warn: true });
    expect(r.detail).toMatch(/^Until \d\d:\d\d\. Follow the National Weather Service/);
    web["api.weather.gov"] = JSON.stringify({ features: [alert("Tornado Warning", "Extreme", "Cancel", t(-600), t(1800)), alert("Tornado Watch", "Extreme", "Alert", t(-600), t(1800)), alert("Blizzard Warning", "Extreme", "Alert", t(7200), null)] });
    expect((await ask("weather", norman)).warn).toBe(false);
    web["api.weather.gov"] = "not json";
    expect((await ask("weather", norman)).headline).toBe("Stormy, 21°C");
    expect(covered(53.8, -1.55)).toBe(false);
    web.sky = weather(3, 9, ',"wind_gusts_10m":104.4');
    expect(await ask("weather", { value: "53.8,-1.55", label: "Leeds" })).toMatchObject({ headline: "Very strong wind", warn: true, sky: "wind", detail: "Gusts of 104 km/h. Check your local weather warnings." });
  });
  /** A game, as SportScore tells it. A team's address is its name in small letters. */
  const slug = (team: string) => team.toLowerCase().replace(/&amp;/g, "").replace(/[^a-z]+/g, "-");
  const played = (home: string, away: string, hs: number | null, as: number | null, kick: Date, status: string) => ({ home, away, home_slug: slug(home), away_slug: slug(away), home_score: hs === null ? null : String(hs), away_score: as === null ? null : String(as), status, url: `/${slug(home)}${slug(away)}${+kick}/`, time: kick.toISOString().replace(".000Z", "+00:00") });
  const game = (home: string, away: string, hs: number | null, as: number | null, day: string) => played(home, away, hs, as, new Date(`${day}T15:00`), hs === null ? "upcoming" : "finished");
  const games = (...matches: object[]) => { web["widget/team/"] = JSON.stringify({ matches }); };
  const arsenal = () => ask("football", { value: "arsenal", label: "Arsenal" });
  it("follows a team", async () => {
    fresh();
    games(game("Brighton &amp; Hove", "Arsenal", null, null, "2026-12-30"), game("Chelsea FC", "Arsenal", 1, 2, "2026-12-26"));
    expect(await arsenal()).toMatchObject({ headline: "Beat Chelsea FC 2-1", detail: "Next: Brighton & Hove, Wed 30 Dec", mood: "happy" });
    games(game("Arsenal", "Chelsea FC", 0, 4, "2026-12-26"));
    expect((await arsenal()).mood).toBe("poorly");
    games(game("Arsenal", "Chelsea FC", 0, 4, "2026-12-20"));
    expect(await arsenal()).toMatchObject({ headline: "Lost to Chelsea FC 0-4", mood: "calm" });
    games();
    expect(await arsenal()).toMatchObject({ headline: "No games just now", problem: "" });
  });
  it("follows a match day from breakfast to full time", async () => {
    fresh();
    const kick = new Date(2026, 11, 27, 15), chelsea = game("Arsenal", "Chelsea FC", 0, 4, "2026-12-26");
    games(played("Fulham", "Arsenal", null, null, kick, "upcoming"), game("Arsenal", "Leeds", null, null, "2026-12-30"), chelsea);
    expect(await arsenal()).toMatchObject({ pose: "matchday", headline: "Fulham today", detail: "Kick-off 15:00", game: { kick: kick.getTime(), home: false } });
    now = new Date(kick.getTime() + 50 * 60_000);
    games(played("Fulham", "Arsenal", 1, 0, kick, "live"), chelsea); // a score so far is not a result
    expect(await arsenal()).toMatchObject({ pose: "playing", headline: "0-1 down to Fulham", detail: "Still playing", mood: "sad", game: { score: [0, 1], form: "L" } });
    games({ ...played("Fulham", "Arsenal", 1, 2, kick, "live"), live_minute: "34" }, chelsea);
    expect(await arsenal()).toMatchObject({ headline: "2-1 up against Fulham", detail: "After 34 minutes" });
    games(played("Fulham", "Arsenal", null, null, kick, "live"), chelsea);
    expect(await arsenal()).toMatchObject({ headline: "Playing Fulham now", game: { score: null } });
    now = new Date(kick.getTime() + 150 * 60_000); // extra time
    games(played("Fulham", "Arsenal", 1, 1, kick, "live"), chelsea);
    expect((await arsenal()).headline).toBe("1-1 with Fulham");
    now = new Date(kick.getTime() + 125 * 60_000);
    games(played("Fulham", "Arsenal", null, null, kick, "unknown"), chelsea);
    expect(await arsenal()).toMatchObject({ pose: "match", headline: "Full time" });
    games(played("Fulham", "Arsenal", 1, 1, kick, "finished"), chelsea);
    expect(await arsenal()).toMatchObject({ pose: "draw", headline: "Drew with Fulham 1-1", game: { kind: "draw", score: [1, 1], form: "LD" } });
    games(played("Fulham", "Arsenal", null, null, new Date(now.getTime() - 1_800_000), "postponed"), game("Arsenal", "Leeds", null, null, "2026-12-30"));
    expect((await arsenal()).headline).toBe("Next: Leeds");
  });
  it("knows a quiet week from a summer, and each sport's own words", async () => {
    fresh();
    games(game("Arsenal", "Chelsea FC", 0, 3, "2026-12-20"), game("Arsenal", "Leeds", null, null, "2026-12-31"));
    expect(await arsenal()).toMatchObject({ pose: "match", game: { foe: "Leeds", sleeps: 4 } });
    at(2027, 6, 20);
    games(game("Arsenal", "Leeds", null, null, "2027-08-14"));
    expect(await arsenal()).toMatchObject({ pose: "rest", headline: "Next: Leeds" });
    fresh();
    const giants = (sport: Config["sport"]) => ask("football", { value: "giants", label: "Giants", sport }), won = game("Giants", "Eagles FC", 110, 100, "2026-12-26");
    games(won, game("Somebody", "Else entirely", 1, 0, "2026-12-27"));
    expect(await giants("basketball")).toMatchObject({ pose: "win", headline: "Beat Eagles FC 110-100", game: { sport: "basketball" } });
    expect((await giants("soccer")).pose).toBe("bigwin");
    const kick = new Date(2026, 11, 27, 18);
    games(won, played("Fulham", "Giants", null, null, kick, "upcoming"));
    expect((await giants("basketball")).detail).toBe("Tip-off 18:00");
    now = new Date(kick.getTime() + 150 * 60_000);
    expect((await giants("basketball")).pose).toBe("playing");
    now = new Date(kick.getTime() + 170 * 60_000);
    expect((await giants("basketball")).headline).toBe("Final");
    for (const waiting of ["gridiron", "baseball", "hockey"] as const) expect(await giants(waiting)).toMatchObject({ mood: "calm", problem: expect.stringMatching(/^No .+ scores just now$/) });
    expect(colours("#132257,#101f50")).toEqual(["#132257", "#ffffff"]);
    expect(colours("#ffffff,")).toEqual(["#ffffff", "#33415c"]);
  });
  const found = (...names: string[]) => JSON.stringify({ teams: names.map((name) => ({ name, slug: slug(name) })), players: [{ name: "Noah Leeds" }] });
  it("offers a club before its youth sides, and finds an old number by its name", async () => {
    fresh();
    web["limit=8&sport=football"] = found("Leeds United", "Leeds United U21", "Leeds United FC Women", "Leeds United XI", "Leeds Utd (R)");
    web["limit=8&sport=basketball"] = found("Leeds Force");
    expect((await search(net, "football", "leeds")).map((t) => [t.sport, t.value])).toEqual([["soccer", "leeds-united"], ["soccer", "leeds-united-fc-women"], ["basketball", "leeds-force"]]);
    games(game("Arsenal", "Chelsea FC", 2, 0, "2026-12-26"));
    web["limit=8&sport=football"] = found("Arsenal Tula", "Arsenal");
    delete web["limit=8&sport=basketball"];
    web["limit=8&sport=basketball"] = found();
    expect((await ask("football", { value: "133604", label: "Arsenal" })).headline).toBe("Beat Chelsea FC 2-0");
    web["limit=8&sport=football"] = found();
    expect((await ask("football", { value: "133604", label: "Arsenal" })).problem).toBeTruthy();
  });
  const chart = (currency: string, price: number, close: (number | null)[], day?: string, ahead = 0) => JSON.stringify({ chart: { result: [{ meta: { currency, regularMarketPrice: price, chartPreviousClose: 1, ...(day ? { regularMarketTime: Date.parse(`${day}Z`) / 1000 - ahead * 3600, gmtoffset: ahead * 3600 } : {}) }, indicators: { quote: [{ close }] } }] } });
  it("grows a garden from prices", async () => {
    fresh();
    const apple = () => ask("company", { value: "AAPL", label: "Apple Inc." });
    web["chart/AAPL"] = chart("USD", 206, [190, null, 200, 206]);
    expect(await apple()).toMatchObject({ subject: "Apple", headline: "Up 3.0% today", detail: "$206.00 a share", series: [190, 200, 206] });
    for (const [pose, ...v] of [["bigup", 100, 101, 105], ["up", 100, 101, 102], ["level", 100, 101, 101.1], ["down", 100, 101, 100], ["bigdown", 100, 101, 96], ["bigdown", 100, 100, 93.5], ["tears", 100, 100, 92.9], ["rebound", 110, 108, 106, 104, 105], ["swing", 100, 104, 99, 103, 98, 102, 100]] as [string, ...number[]][]) {
      web["chart/AAPL"] = chart("USD", v[v.length - 1], v);
      expect((await apple()).pose).toBe(pose);
    }
    web["chart/AAPL"] = chart("USD", 206, [200, 206], "2026-12-24T13:00:00", -5);
    expect(await apple()).toMatchObject({ headline: "Up 3.0% on Thursday", pose: "shut", mood: "calm" });
    web["chart/TSCO.L"] = chart("GBp", 380, [400, 380]);
    expect(await ask("company", { value: "TSCO.L", label: "Tesco PLC" })).toMatchObject({ detail: "£3.80 a share", headline: "Down 5.0% today" });
  });
  it("feels a coin, but it takes more to move", async () => {
    fresh();
    const coin = (closes: number[], ago: number) => JSON.stringify({ closes, at: [now.getTime() - ago - 86_400_000, now.getTime() - ago] });
    web["fini.boo/api/coin?coin=dogecoin"] = coin([0.05, 0.048], 9 * 60_000);
    expect(await ask("coin", { value: "dogecoin", label: "Dogecoin" })).toMatchObject({ headline: "Down 4.0% today", detail: "One costs $0.0480", pose: "down" });
    web["fini.boo/api/coin?coin=bitcoin"] = coin([50000, 42000], 2 * 86_400_000); // an old price never passes for today's
    expect(await ask("coin", { value: "bitcoin", label: "Bitcoin" })).toMatchObject({ headline: "Down 16.0% on Friday", detail: "One costs $42,000.00", pose: "tears" });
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
  it("offers only shares and funds", async () => {
    fresh();
    web["finance/search"] = JSON.stringify({ quotes: [{ symbol: "BTC-USD", quoteType: "CRYPTOCURRENCY" }, { symbol: "AAPL", shortname: "Apple Inc.", quoteType: "EQUITY" }, { symbol: "BTCC-B.TO", shortname: "Purpose Bitcoin ETF", quoteType: "ETF" }, { symbol: "VUSA.L", quoteType: "ETF" }] });
    expect(await search(net, "company", "a stock")).toHaveLength(1);
    expect(await search(net, "investments", "a stock")).toHaveLength(2);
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
    for (const s of ["weather", "football", "company", "coin", "steam", "chess"]) expect(await ask(s, { value: "1,2", label: "x" })).toMatchObject({ mood: "calm", headline: "Couldn't check just now" });
  });
  it("says what the Android widget says", () => {
    const java = readFileSync(new URL("../../../android/app/src/main/java/boo/fini/widget/Sources.java", import.meta.url), "utf8"), ours = readFileSync(new URL("./sources.ts", import.meta.url), "utf8");
    for (const [, line] of java.matchAll(/r\.say = "((?:[^"\\]|\\.)+)";/g)) expect(ours, line).toContain(line);
  });
});

describe("Norway's forecast", () => {
  const LONDON = "Europe/London", LAT = 53.8, LNG = -1.55, H = 3_600_000;
  /** Two and a half days of hours, then every six for a week, as Norway sends it. */
  const met = (from: number, symbol_code: string, temp: number, rain: number) => ({ properties: { timeseries: Array.from({ length: 88 }, (_, i) => {
    const next = { summary: { symbol_code }, details: { precipitation_amount: rain * (i < 60 ? 1 : 6), probability_of_precipitation: 90 } };
    return { time: new Date(from + (i < 60 ? i : 60 + (i - 60) * 6) * H).toISOString().replace(".000", ""), data: { instant: { details: { air_temperature: temp + (i < 60 ? 0 : i % 2), wind_speed: 5, wind_from_direction: 270, relative_humidity: 80, cloud_area_fraction: rain ? 100 : 0 } }, ...(i < 60 ? { next_1_hours: next } : {}), ...(i < 87 ? { next_6_hours: next } : {}) } };
  }) } });
  it("comes out in the chat's shape", () => {
    const at = Date.parse("2026-07-01T09:20:00Z"), f = forecast(merge(null, met(Date.parse("2026-07-01T09:00:00Z"), "lightrainshowers_day", 14.6, 0.5), at, LAT, LNG, LONDON), at, 1, 9, LAT, LNG, LONDON);
    expect(f).toMatchObject({ utc_offset_seconds: 3600, current: { weather_code: 80, wind_speed_10m: 18, gusts_guessed: true } });
    for (const v of Object.values(f.hourly) as unknown[][]) expect(v).toHaveLength(240);
    for (const v of Object.values(f.daily) as unknown[][]) expect(v).toHaveLength(10);
    expect(f.hourly.time[0]).toBe("2026-06-30T00:00");
    expect([f.hourly.temperature_2m[5], f.daily.precipitation_sum[0]]).toEqual([null, null]); // yesterday isn't known on the first day
    expect(f.daily.precipitation_sum[6]).toBeCloseTo(12); // a day of six-hour steps rains as much as one of hours
    expect(f.daily.sunrise[1]).toMatch(/^2026-07-01T04:4/);
    expect(f.daily.sunset[1]).toMatch(/^2026-07-01T21:4/);
  });
  it("turns its names into our numbers", () => {
    expect(["clearsky_day", "fair_night", "partlycloudy_polartwilight", "cloudy", "fog", "lightrain", "rain", "heavyrain", "lightrainshowers_day", "heavyrainshowers_night", "lightsnow", "snow", "heavysnowshowers_day", "sleet", "heavyrainandthunder", "lightssnowshowersandthunder_day"].map(codeOf))
      .toEqual([0, 1, 2, 3, 45, 61, 63, 65, 80, 82, 71, 73, 86, 66, 95, 95]);
  });
  const phone = () => {
    const files: Record<string, string> = {}, p = { asked: [] as string[], sent: "" as string | null };
    const get: Fetch = async (url, since) => { p.asked.push(`${url} ${since}`); if (p.sent === null) throw new Error("no signal"); return { text: p.sent, changed: "Mon", next: 0 }; };
    const sky = (patience = 0) => skyFrom(get, { load: (n) => files[n] ?? null, save: (n, t) => void (files[n] = t) }, () => LONDON, patience);
    return Object.assign(p, { sky });
  };
  it("asks when the last one has run out, and the widget seldom", async () => {
    const p = phone(), app = p.sky(), widget = p.sky(3 * H), t = Date.parse("2026-12-28T10:00:00Z"), ask = (s: typeof app, hours: number) => s(LAT, LNG, 1, 9, new Date(t + hours * H));
    p.sent = JSON.stringify(met(t, "rain", 9, 1));
    await ask(app, 0);
    expect(p.asked).toEqual(["https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=53.80&lon=-1.55 "]);
    await ask(app, 0.5);
    await ask(widget, 2.5);
    expect(p.asked).toHaveLength(1);
    p.sent = null;
    expect((await ask(widget, 20)).current.weather_code).toBe(63);
    expect(p.asked[1]).toMatch(/ Mon$/);
    await expect(p.sky()(95, 0, 1, 9, new Date(t))).rejects.toThrow();
  });
  it("remembers a fortnight of rain", async () => {
    const p = phone(), sky = p.sky();
    let t = Date.parse("2026-11-01T09:00:00Z"), f: any;
    for (let day = 0; day < 20; day++, t += 24 * H) { p.sent = JSON.stringify(met(t, day < 13 ? "clearsky_day" : "rain", 9, day < 13 ? 0 : 1)); f = await sky(LAT, LNG, 60, 7, new Date(t)); }
    expect(f.daily.time).toHaveLength(67);
    const [kind, days] = spellOf(f.daily, 60, "rain");
    expect(kind).toBe("long");
    expect([6, 7]).toContain(days);
    t -= 24 * H;
    expect(spellOf((await sky(LAT + 5, LNG, 60, 7, new Date(t))).daily, 60, "rain")[0]).toBe(""); // a new town has nothing to remember yet
  });
  it("knows the clocks, at sea too", () => {
    expect([ahead("Asia/Kolkata", 0), ahead("-3", 0), ahead(LONDON, Date.parse("2026-07-01T00:00Z"))]).toEqual([5.5 * H, -3 * H, H]);
  });
  it("answers the chat, and nobody else", async () => {
    fresh();
    web.sky = weather(0, 5);
    expect(await look(net, "https://api.open-meteo.com/v1/forecast?latitude=53.8&longitude=-1.55&forecast_days=9", now)).toHaveProperty("current");
    expect(await look(net, "https://geocoding-api.open-meteo.com/v1/search?count=1&name=Leeds", now)).toMatchObject({ results: [{ country_code: "GB" }] });
    for (const bad of ["https://api.open-meteo.com.example.com/v1/forecast?latitude=1&longitude=1&forecast_days=9", "file:///etc/hosts", "https://api.open-meteo.com/v1/forecast?latitude=1"]) await expect(look(net, bad, now)).rejects.toThrow();
  });
});

describe("totals", () => {
  it("counts a widget once, the next day and a week later", () => {
    const first = new Date(2026, 11, 28, 22).getTime(), day = 24 * 3_600_000, { kept, what } = count(null, first);
    expect([kept.day, what]).toEqual(["2026-12-28", "widget"]);
    const been = { ...kept, done: ["widget"] };
    expect(count(been, first).what).toBeNull();
    expect(count(been, first + 3 * 3_600_000).what).toBeNull(); // still up past midnight
    expect(count(been, first + day).what).toBe("widget_next_day");
    expect(count({ ...been, done: ["widget", "widget_next_day"] }, first + day).what).toBeNull();
    expect(count(been, first + 5 * day).what).toBeNull();
    expect(count(been, first + 8 * day).what).toBe("widget_week_later");
    expect(count(kept, first + 20 * day).what).toBeNull();
    expect(count({ day: "1970-01-01" }, first).what).toBeNull(); // they asked not to be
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
    const day = await read(net, { battery: 100, charging: false }, new Date(2026, 5, 1, 10, 0), "daylight", {});
    expect((await plan({ finis: [8], favourite: 8 }, 8, "", day, new Date(2026, 5, 1, 10, 0))).entries.map((e) => e.look.headline)).toEqual(expect.arrayContaining(["Good morning", "Good afternoon", "Good evening"]));
  });
  it("asks for the pack first", () => { expect(lookAt({}, 0, "", null, new Date()).headline).toBe("Tap to open your pack"); });
  it("only draws pictures that exist", () => {
    const has = (n: string) => existsSync(new URL(`../../public/worlds/${n}.webp`, import.meta.url));
    for (const source of ["weather", "football", "company", "steam", "countdown"]) for (const sky of ["rain", "snow", "frost", "tornado"]) for (const pose of ["up", "shut", "tears", "down", "win", "bigloss", "playing"]) for (const t of ["2026-12-27T12:00:00Z", "2026-12-27T16:20:00Z", "2026-12-27T23:30:00Z"]) {
      const l = lookAt({ ...state, links: { 7: { source, config: TWO } } }, 7, "", { ...rain, sky, pose, series: [1, 3, 2, 5, 4, 6, 3, 8, 9] }, new Date(t));
      for (const m of paint(l, 364, 382).far) if (m.do === "picture") expect(has(m.name) || (!!m.or && has(m.or)), m.name).toBe(true);
    }
  });
});
