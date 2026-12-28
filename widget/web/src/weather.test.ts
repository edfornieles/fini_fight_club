import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Forecast, likely, type Look, twice } from "./forecast";
import { DRY, type Kind, made, week } from "./weather.fixture";
import { aboutSky, type Before, isWeather, official, placeIn, weatherAnswer } from "./weatherTalk";

const LEEDS = { at: "53.8,-1.55", name: "Leeds" };
let sky: Forecast, urls: string[] = [], n = 0;
const look = async (url: string) => {
  urls.push(url);
  if (!url.includes("geocoding")) return sky;
  const name = decodeURIComponent(url.split("name=")[1]);
  return name === "Xyzzy" ? {} : { results: [{ latitude: 40, longitude: -n, name, country_code: name === "New York" ? "US" : "FR" }] };
};
/** Leeds at 1pm on Sunday 27 December 2026, unless told otherwise. A new spot each time, so nothing is remembered from the last test. */
const ask = async (q: string, hour = 13, before?: Before) => weatherAnswer(q, { town: { ...LEEDS, at: `${n},1` }, now: Date.parse(`2026-12-27T${String(hour).padStart(2, "0")}:20Z`), look, before });
const text = async (q: string, hour?: number) => (await ask(q, hour))?.text;
beforeEach(() => { sky = week(13); urls = []; n++; });

describe("knowing a weather question", () => {
  it.each(["what's the weather?", "will it rain today", "do I need an umbrella", "is it cold?", "weather", "tonight?", "what about Saturday?", "should I evacuate", "good day for a walk?", "why is the sky blue", "at 3pm tomorrow will it rain", "I want to know if it will rain", "how's tomorrow looking"])("yes: %s", (q) => expect(isWeather(q)).toBe(true));
  it.each(["hello", "good morning", "good night", "night night", "I'm cold", "are you hungry", "tell me a joke", "do you like rain", "you're cool", "cool story", "I'm scared of thunder", "my dog died in the rain", "what's for dinner", "will we win the game tomorrow?", "how are you", "I love snow"])("no: %s", (q) => expect(isWeather(q)).toBe(false));
  it("leaves bare times alone when it watches something else", () => {
    expect(aboutSky("what about Saturday?")).toBe(false);
    expect(aboutSky("will it rain?")).toBe(true);
  });
  it.each([["will it rain in Paris tomorrow?", "Paris"], ["what's the weather in New York", "New York"], ["Tokyo weather", "Tokyo"], ["weather in bury st edmunds on tuesday morning", "bury st edmunds"], ["how about Lisbon?", "Lisbon"], ["São Paulo weather?", "São Paulo"]])("finds the place in: %s", (q, p) => expect(placeIn(q)).toBe(p));
  it.each(["will it rain in the morning", "will it rain in 3 hours", "is it good for a walk", "weather on New Year's Eve", "weather at 14:30", "are there any weather warnings", "temperature in celsius", "what's the weather in july", "today's weather"])("finds no place in: %s", (q) => expect(placeIn(q)).toBeUndefined());
});

describe("answers come from the forecast", () => {
  it("doesn't make up a yesterday it never saw", async () => {
    for (const k of Object.keys(sky.hourly)) if (k !== "time") (sky.hourly as Record<string, unknown[]>)[k].fill(null, 0, 24);
    expect(await text("did it rain yesterday?")).toBe("I only started watching Leeds today. Ask me tomorrow and I'll know.");
    expect(await text("will it rain today?")).toMatch(/rain|dry/);
  });
  it("says so when the gusts are worked out from the wind", async () => {
    sky.hourly.wind_speed_10m.fill(30); sky.hourly.wind_gusts_10m.fill(45);
    const sure = await text("how windy will it be tomorrow?");
    n++;
    sky.current.gusts_guessed = true;
    expect(sure).toMatch(/gusts of \d/);
    expect(await text("how windy will it be tomorrow?")).toBe(sure!.replace("gusts of", "gusts of maybe"));
  });
  it.each([
    ["is it raining?", "No, it's dry in Leeds right now."],
    ["will it rain tomorrow?", "Yes, rain is most likely from 2pm to 7pm tomorrow. 80% chance."],
    ["will it rain today?", "No, it looks dry today. Only a 5% chance of rain."],
    ["when will it rain next?", "The next proper rain looks like 2pm tomorrow. 80% chance."],
    ["how much rain tomorrow", "About 9mm tomorrow."],
    ["will it rain at 3pm tomorrow", "Yes, rain is likely at 3pm tomorrow. 80% chance."],
    ["how cold is it", "It's 8°C in Leeds, and feels like 5°C."],
    ["how hot will it get tomorrow", "Tomorrow will be 5°C to 10°C."],
    ["is it warmer than yesterday?", "Today is colder than yesterday: 8°C instead of 9°C."],
    ["will it snow on Wednesday", "Yes, snow's in the forecast on Wednesday: about 6cm, starting around 3am."],
    ["did it rain yesterday", "Yes, it rained yesterday: about 6mm."],
    ["what time is sunset", "The sun goes down at 3:58pm today. It's properly dark about half an hour later."],
    ["what's the hottest day this week", "Saturday looks hottest this week: 12°C."],
    ["temperature in fahrenheit", "It's 46°F in Leeds, and feels like 41°F."],
  ])("%s", async (q, a) => expect(await text(q)).toBe(a));
  it("knows when the rain will stop", async () => {
    sky = made("2026-12-26", [DRY, { code: 61, lo: 5, hi: 9, chance: 90, mm: 6, wet: [10, 17] }], 13);
    expect(await text("when will it stop raining?")).toBe("It should ease off around 5pm.");
    expect(await text("do I need an umbrella?")).toBe("Yes, take it. It's raining in Leeds right now. It should ease off around 5pm.");
  });
  it("uses the town's own clock", async () => {
    sky = made("2026-12-26", [DRY, DRY, { ...DRY, code: 61, chance: 90, mm: 5 }], 23, "Asia/Tokyo", 9 * 3600);
    expect(await text("will it rain tomorrow?", 14)).toMatch(/^Yes/);
    expect(await text("is it dark?", 14)).toMatch(/^Yes, it's dark/);
  });
  it("remembers what they were talking about", async () => {
    const first = await ask("will it rain in Paris today?"), then = await ask("and tomorrow?", 13, first!.before);
    expect(first!.text).toMatch(/^Paris: No/);
    expect(then!.text).toMatch(/^Paris: Yes, rain is most likely from 2pm/);
  });
  it("uses miles an hour in Britain and America, and kilometres elsewhere", async () => {
    expect(await text("how windy is it")).toContain("7mph");
    expect(await text("how windy is it in Paris")).toContain("12km/h");
  });
  it("only ever asks for forecasts and places, and sends nothing they said", async () => {
    await ask("will it rain on my secret birthday in Paris tomorrow?");
    expect(urls.length).toBe(2);
    for (const u of urls) { expect(u).toMatch(/^https:\/\/(api|geocoding-api)\.open-meteo\.com\/v1\/(forecast|search)\?/); expect(u).not.toContain("secret"); }
  });
});

describe("it never makes things up", () => {
  it("says when it can't look", async () => {
    const a = await weatherAnswer("will it rain?", { town: { ...LEEDS, at: "9,9" }, now: 0, look: () => Promise.reject(new Error("offline")) });
    expect(a!.text).toBe("I tried to look, but I can't reach the forecast just now. I'd rather not guess.");
  });
  it.each(["weather in July", "will it snow next winter", "weather on the 20th"])("won't guess that far: %s", async (q) => expect(await text(q)).toMatch(/further than anyone can see/));
  it.each(["is the pollen high?", "when is high tide", "what's the air quality like"])("says it can't see: %s", async (q) => expect(await text(q)).toMatch(/I can't see .* I'd rather not guess/));
  it("says when it can't find a place", async () => expect(await text("weather in Xyzzy")).toMatch(/can't find Xyzzy/));
  it("copes with gaps in the forecast", async () => {
    sky.hourly.precipitation_probability = sky.hourly.precipitation_probability.map(() => null);
    for (const q of ["will it rain tomorrow?", "do I need an umbrella", "what's the weather", "good day for a picnic?"]) expect(await text(q)).not.toMatch(/NaN|Infinity|undefined|null/);
  });
});

describe("dangerous weather", () => {
  it.each(["is it safe to go out in the storm?", "is it safe to drive tomorrow?", "is there a tornado coming", "should I evacuate", "are there any weather warnings?", "will it flood", "is it dangerous outside", "is it safe outside now", "is there a hurricane coming to Leeds on Friday"])("points to the official service: %s", async (q) => {
    const a = await ask(q);
    expect(a!.link).toMatchObject({ label: "Met Office warnings" });
    expect(a!.text).toMatch(/Please check the Met Office/);
    expect(a!.text).not.toMatch(/\b(yes|no|you're safe|(?<!if )it's safe|don't worry|fine)\b/i);
  });
  it("adds where to check when the forecast itself is bad", async () => {
    for (const q of ["what's the weather on Friday", "will it be windy on Friday", "will it rain on Friday", "good day for a walk on Friday?", "weather this week"]) {
      const a = await ask(q);
      expect(a!.text, q).toMatch(/check the Met Office for warnings/i);
      expect(a!.link, q).toBeTruthy();
    }
    expect((await ask("what's the weather tomorrow"))!.link).toBeUndefined();
  });
  it("doesn't call nothing \"only a 0% chance\"", async () => {
    sky = made("2026-12-26", [DRY, { ...DRY, chance: 0 }, DRY], 13);
    expect((await ask("will it rain today?"))!.text).toBe("No, it looks dry today. No rain in the forecast at all.");
  });
  it.each<[string, Kind]>([["heat", { code: 0, lo: 28, hi: 43, chance: 0 }], ["cold", { code: 0, lo: -30, hi: -20, chance: 0 }], ["ice", { code: 66, lo: -1, hi: 1, chance: 90, mm: 4 }], ["gusts", { ...DRY, gust: 110 }]])("notices dangerous %s", async (_, kind) => {
    sky = made("2026-12-26", [DRY, DRY, kind], 13);
    expect((await ask("what's the weather tomorrow?"))!.link).toBeTruthy();
  });
  it.each([["Europe/London", "", "the Met Office"], ["Europe/Paris", "", "Meteoalarm"], ["America/Chicago", "", "the National Weather Service"], ["America/Toronto", "", "Environment Canada"], ["Australia/Sydney", "", "the Bureau of Meteorology"], ["Asia/Tokyo", "", "your country's official weather service"], ["America/Bogota", "CO", "your country's official weather service"], ["Europe/London", "GB", "the Met Office"]])("knows who to ask in %s", (zone, country, name) => expect(official(zone, country).name).toBe(name));
});

describe("the way people really type", () => {
  const known = /^(paris|london|rome|edinburgh|leeds)$/i;
  const talk = async (...lines: string[]) => { // a conversation, with only a few towns on the map
    let before: Before | undefined, said: Awaited<ReturnType<typeof weatherAnswer>> = null;
    for (const q of lines) {
      said = await weatherAnswer(q, { town: { ...LEEDS, at: `${n},1` }, now: Date.parse("2026-12-27T13:20Z"), before, look: async (url) => (!url.includes("geocoding") ? sky : known.test(decodeURIComponent(url.split("name=")[1])) ? { results: [{ latitude: 41, longitude: -n, name: decodeURIComponent(url.split("name=")[1]).replace(/^./, (c) => c.toUpperCase()), country_code: "FR" }] } : {}) });
      before = said?.before ?? before;
    }
    return said?.text ?? null;
  };
  it.each<[string, RegExp]>([
    ["wats the wether like", /^Sunshine in Leeds/], ["whats it doing outside", /^Sunshine in Leeds/], ["weather tmrw", /^Tomorrow in Leeds/], ["whats tomorrow like", /^Tomorrow in Leeds/], ["whats the temp", /^It's 8°C/], ["is it raining in paris rn", /dry in Paris/],
    ["going to rome on friday what should i pack", /^Rome: It feels like/], ["is the sun coming out today", /sky/], ["how long will the rain last tomorrow", /^From 2pm to 7pm/], ["can i paint the fence tomorrow", /^Not the best/], ["when should i walk the dog", /^Around 2pm looks best/],
    ["weather for tuesday and wednesday", /^Tuesday: fog.*Wednesday: snow/], ["20c in f", /^20°C is 68°F/], ["what does amber warning mean", /be prepared/], ["is climate change real", /^It's real/], ["it's freezing", /^It is\./], ["its snowing!!!", /^Is it\?/], ["what was the weather in 1990", /yesterday/], ["where do you get your weather from", /Open-Meteo/],
  ])("%s", async (q, a) => expect(await talk(q)).toMatch(a));
  it("keeps hold of the place, the day and the question", async () => {
    expect(await talk("will it rain?", "when")).toMatch(/^The next proper rain looks like 2pm tomorrow/);
    expect(await talk("weather in paris", "tomorrow?", "and rome?")).toMatch(/^Tomorrow in Rome/);
    expect(await talk("will it rain?", "rome?")).toMatch(/^Rome: No/);
    expect(await talk("what's tomorrow like", "and the day after?")).toMatch(/^On Tuesday in Leeds/);
    expect(await talk("weather in paris", "and here?")).toMatch(/Leeds/);
  });
  it.each(["thanks", "Cool", "really?", "lol", "work tomorrow"])("doesn't look for a town called %s", async (q) => expect(await talk("will it rain?", q)).toBeNull());
  it.each<[string, RegExp]>([["can i walk on the frozen lake", /^Stay off it/], ["my street is flooding", /somewhere high/], ["theres lightning should i get out of the bath", /baths/], ["there's a tornado what do i do", /^Get inside now/], ["i'm stuck in the snow", /emergency number/]])("puts safety first: %s", async (q, a) => { const said = await ask(q); expect(said!.text).toMatch(a); expect(said!.link).toBeTruthy(); });
  it("picks the place they mean, not the first of that name", async () => {
    const map: Look = async () => ({ results: [{ latitude: 1, longitude: 1, name: "Perth", country_code: "GB", population: 47000 }, { latitude: 2, longitude: 2, name: "Perth", country_code: "AU", population: 2000000 }] });
    expect(await likely("Perth", map)).toMatchObject({ country: "AU" });
    const two: Look = async () => ({ results: [{ latitude: -33, longitude: 152, name: "Newcastle", country_code: "AU", population: 322000 }, { latitude: 55, longitude: -1.6, name: "Newcastle", country_code: "GB", population: 192000 }] });
    expect(await likely("newcastle", two, "53.8,-1.5")).toMatchObject({ country: "GB" });
    expect(await likely("newcastle", two, "-33.8,151.2")).toMatchObject({ country: "AU" });
    for (const big of ["cornwall", "scotland", "the uk", "the lake district", "california"]) expect((await ask(`weather in ${big}`))!.text).toMatch(/Which town/);
    expect((await ask("is it warmer in scotland or paris"))!.text).toMatch(/Which town/);
  });
  it("tries a dropped connection once more, then gives up", async () => {
    let tries = 0;
    await expect(twice(async () => { if (++tries < 2) throw new Error("dropped"); return "sky"; }, 0)("x")).resolves.toBe("sky");
    tries = 0;
    await expect(twice(async () => { tries++; throw new Error("gone"); }, 0)("x")).rejects.toThrow("gone");
    expect(tries).toBe(2);
  });
  it("asks which town when it's a whole country", async () => {
    expect((await weatherAnswer("weather in spain", { town: LEEDS, now: Date.parse("2026-12-27T13:20Z"), look: async () => ({ results: [{ latitude: 40, longitude: -4, name: "Spain", country_code: "ES", feature_code: "PCLI" }] }) }))!.text).toMatch(/Which town/);
  });
  it.each(["this weather is depressing", "do you like the rain", "where do you go when it rains", "weather joke", "im going to be late"])("leaves chat alone: %s", (q) => expect(isWeather(q)).toBe(false));
});

describe("whatever they ask", () => {
  it("answers in words, short enough for a bubble, at any hour", async () => {
    const topics = ["weather", "will it rain", "will it snow", "is it icy", "will there be thunder", "is it foggy", "how cold will it be", "how windy will it be", "when is sunrise", "when is sunset", "how long is the day", "will it be sunny", "will it be cloudy", "can I see the stars", "will there be a rainbow", "how humid is it", "do I need sun cream", "do I need an umbrella", "what should I wear", "can I dry the washing outside", "good day for a run", "which day is best", "is it safe"];
    const times = ["", "now", "today", "tonight", "tomorrow", "yesterday", "tomorrow morning", "on Friday", "this weekend", "next week", "at 3pm", "in 5 hours", "over the next 3 days", "on Thursday night", "in 13 days", "at midnight", "last night", "this morning"];
    for (const hour of [0, 4, 9, 16, 23]) {
      sky = week(hour);
      n++;
      for (const t of topics) for (const w of times) {
        const q = `${t} ${w}?`, a = await text(q, hour);
        expect(a, `${q} at ${hour}`).toBeTruthy();
        expect(a, `${q} at ${hour}`).not.toMatch(/NaN|Infinity|undefined|null|\[object|: \.|\.\.|^[a-z]/);
        expect(a!.length, `${q} at ${hour}: ${a}`).toBeLessThan(260);
      }
    }
  });
});

describe("the simulated phone", () => {
  let pretend: typeof import("./pretend"), live: typeof import("./pretendWeather");
  beforeAll(async () => {
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("location", { search: "" });
    [pretend, live] = await Promise.all([import("./pretend"), import("./pretendWeather")]);
  });
  const daily = (days: string, code: number, temp = 9) => async () => ({
    current: { temperature_2m: temp, weather_code: code },
    daily: { weather_code: [...days, 0, 0, 0, 0, 0, 0].map(() => code), temperature_2m_max: [...days, 0, 0, 0, 0, 0, 0].map(() => 10), precipitation_sum: [...days, 0, 0, 0, 0, 0, 0].map((d) => (d === "r" ? 5 : 0)), snowfall_sum: [...days, 0, 0, 0, 0, 0, 0].map((d) => (d === "s" ? 5 : 0)), sunshine_duration: [...days, 0, 0, 0, 0, 0, 0].map((d) => (d === "c" ? 90 : 0)), daylight_duration: [...days, 0, 0, 0, 0, 0, 0].map(() => 100) },
  });
  const config = { value: "53.8,-1.55", label: "Leeds" };
  it("reads the real sky, and how long it has lasted", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00Z"), toFake: ["Date"] }); // at night nobody is tired of the sun
    expect(await live.liveReading(config, daily("ocoorocoocoorocooroorrrrrr", 61))).toMatchObject({ subject: "Leeds", sky: "rain", headline: "Raining, 9°C", spell: "long", say: "Rain, day 6. Even my ears are wrinkly." });
    expect(await live.liveReading(config, daily("ocoorocoocoorocoorrrrrrc", 0))).toMatchObject({ sky: "clear", spell: "rainbow" });
    expect(await live.liveReading(config, daily("ocoorocoocoorocoos", 73, 0))).toMatchObject({ sky: "snow", spell: "first" });
    expect((await live.liveReading(config, () => Promise.reject(new Error("offline")))).problem).toBeTruthy();
    vi.useRealTimers();
  });
  it("says what the screen shows when a weather is chosen", async () => {
    pretend.desk.on = true;
    const now = Date.now(), f = made(new Date(now - 86_400_000).toISOString().slice(0, 10), [], new Date(now).getUTCHours());
    const say = async (q: string) => (await weatherAnswer(q, { town: { ...LEEDS, at: `${++n},1` }, now, look: async () => f, change: live.asPretended }))!.text;
    pretend.desk.sky = "Rain";
    expect(await say("is it raining?")).toMatch(/^Yes, it's raining in Leeds/);
    pretend.desk.sky = "Snow";
    expect(await say("is it snowing?")).toMatch(/^Yes! It's snowing in Leeds right now, and it's 1°C/);
    pretend.desk.sky = "";
    expect(await say("is it raining?")).toMatch(/^No/);
    pretend.desk.on = false;
  });
});
