import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { livingAs, PLAYING } from "./FootballLife";
import { MOOD_CLIP } from "./clips";
import { FEEDS_A_DAY } from "../../../src/world/home";
import { firstThirty, roster } from "../../../src/game/run/roster";

const java = (f: string) => readFileSync(new URL(`../../android/app/src/main/java/boo/fini/widget/${f}.java`, import.meta.url), "utf8");

let trips: typeof import("./trips"), balls: typeof import("./balls"), rally: typeof import("./rally"), SOURCES: typeof import("./sources").SOURCES;
let visits: typeof import("./visits"), POSES: typeof import("./props").POSES, LOOP: typeof import("./clips").LOOP, ALWAYS: string[], posesOf: typeof import("./sources").posesOf;
let care: typeof import("./care");
let game: typeof import("./game"), chat: typeof import("./chat"), families: typeof import("./families"), places: { source: string }[];
beforeAll(async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  [game, chat, families, care] = await Promise.all([import("./game"), import("./chat"), import("./families"), import("./care")]);
  const sources = await import("./sources");
  places = sources.SOURCES.map((s) => ({ source: s.id }));
  posesOf = sources.posesOf;
  vi.stubGlobal("addEventListener", () => {});
  SOURCES = sources.SOURCES;
  [visits, trips, balls, rally] = await Promise.all([import("./visits"), import("./trips"), import("./balls"), import("./rally")]);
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
    while (own.length < firstThirty.length) own = [...own, ...game.drawPack(own, game.NEXT_PACK)];
    expect(new Set(own).size).toBe(30);
    expect(game.drawPack(own, 3)).toEqual([]);
  });
});

describe("looking after them", () => {
  const start = () => game.useGame.setState({ ...game.FRESH, finis: [1077, 1068], favourite: 1077 });
  it("uses up treats, counts pats and snacks from the home screen, and fills up like the widget says", () => {
    start();
    const at = Date.now(), h = () => care.homeOf(game.useGame.getState().kept);
    care.catchUp([{ do: "feed", fini: 1077, treat: "berry", at }, { do: "cuddle", fini: 1077, treat: "", at }, { do: "feed", fini: 1077, treat: "honey", at }]);
    expect(h().treats).toEqual({ berry: 2, acorn: 1 }); // there was no honey
    expect(care.closeness(h(), 1077)).toBe(2 + Number(care.favouriteFood(1077) === "berry"));
    care.feed(1077, "berry");
    care.feed(1077, "berry");
    expect(care.hungry(h(), 1077)).toBe(false);
    expect(care.feed(1077, "acorn").ok).toBe(false);
    expect(java("Care")).toContain(`FEEDS_A_DAY = ${FEEDS_A_DAY}`);
  });
  it("puts stars straight in the purse when nobody is signed in, once", () => {
    start();
    const before = game.useGame.getState().stars, { stars } = care.act({ do: "gift" });
    expect(stars).toBeGreaterThan(0);
    expect(care.act({ do: "gift" }).ok).toBe(false);
    expect(game.useGame.getState().stars).toBe(before + stars);
    expect(care.starsOf(game.useGame.getState())).toBe(before + stars);
  });
  it("leaves the widget a note it can read", () => {
    start();
    const saved = JSON.parse((game.useGame.getState().set({}), localStorage.getItem("fini")!));
    expect(saved.larder).toMatchObject({ treats: { berry: 3, acorn: 1 }, loves: { 1077: care.favouriteFood(1077) } });
    for (const k of Object.keys(saved.larder)) expect(java("Care")).toContain(`"${k}"`);
  });
});

describe("the collection", () => {
  it("has a pocket for every Fini, by family and by clan, under names people know", async () => {
    const { arrange } = await import("../../../src/components/cards/arrange");
    for (const by of ["family", "clan"] as const) {
      const { pockets, groups } = arrange(firstThirty.map((fini, i) => ({ fini, have: !i })), by), all = pockets.flatMap((p) => (p ? [p.fini.tokenId] : []));
      expect(all.length).toBe(30);
      expect(new Set(all).size).toBe(30);
      expect(groups.reduce((n, g) => n + g.have, 0)).toBe(1);
      for (const g of groups) expect(g.name).not.toMatch(/^[A-Z]{3,5}$/);
    }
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
    for (const [, pose] of java("FiniWidget").matchAll(/react\(c, m, id, (?:ate \? "(?:\w+)" : )?"(\w+)"/g)) expect(ALWAYS).toContain(pose);
  });
});

describe("the days a link gives it", () => {
  it("has somewhere to be and something to do for every one of them", async () => {
    const { SOULS, STATES, isSoul } = await import("../../../src/components/three/soul/states"), { DAYS } = await import("./SoulLife"), clips = readFileSync(new URL("./clips.ts", import.meta.url), "utf8");
    for (const s of SOULS) {
      expect(STATES[s], s).toBeTruthy();
      for (const c of [DAYS[s].stance, ...DAYS[s].first.map((p) => p.clip), ...DAYS[s].then.map((p) => p.clip)]) expect(clips, `${s} ${c}`).toContain(`"${c}"`);
      expect(isSoul(s) && !(s in POSES), s).toBe(true); // a name means one thing
    }
    for (const c of ["march", "cosy", "cocoa", "nod", "welcome", "knock", "breathe", "sip", "mooncup", "cantwait"]) expect(existsSync(new URL(`../../../public/anim/fin_custom_${c}.glb`, import.meta.url)), c).toBe(true);
  });
  it("is never sad or cross about your steps, your sleep or your screen", async () => {
    const { DAYS } = await import("./SoulLife");
    for (const s of ["manysteps", "steps", "fewsteps", "sleptwell", "shortnight", "putdown", "screens", "scrolling"] as const) expect(["sad", "poorly"], s).not.toContain(DAYS[s].mood);
  });
  it("has nothing playful about an earthquake that hurt people", async () => {
    const { DAYS } = await import("./SoulLife"), { STATES } = await import("../../../src/components/three/soul/states");
    expect([...DAYS.grave.first, ...DAYS.grave.then]).toEqual([]);
    expect(STATES.grave.hush).toBe(true);
  });
});

describe("the widget's world", () => {
  const world = java("World"), desk = readFileSync(new URL("./Desk.tsx", import.meta.url), "utf8"), lists = (s: string) => [...s.matchAll(/(clear\|cloud[\w|]+|bigup\|[\w|]+)/g)].map((m) => m[1]);
  it("has a photograph for every place, weather and money day, at every time of day", () => {
    const [skies, money] = lists(world).map((s) => s.split("|")), names = ["meadow", "pitch", "garden", "den", "party", ...skies.map((s) => `meadow-${s}`), ...money.map((m) => `garden-${m}`)];
    const files = [...names.flatMap((n) => ["day", "dusk", "night"].map((p) => `${n}-${p}`)), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [`flower-${i}`, `flower-${i}-sad`])];
    for (const f of files) expect(existsSync(new URL(`../public/worlds/${f}.webp`, import.meta.url)), f).toBe(true);
  });
  it("is lit and laid out the same in the simulated phone", () => {
    expect(lists(desk)).toEqual(lists(world));
    const numbers = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number), cut = (s: string, from: string, to: string) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
    expect(numbers(cut(desk, "const BEDS = ", ", SPOTS"))).toEqual(numbers(cut(world, "BEDS = {", ";")));
    expect(numbers(cut(desk, "SPOTS = ", ";"))).toEqual(numbers(cut(world, "spots = {", ";")));
    const tints = (s: string) => s.match(/\b0\.\d+/g);
    expect(tints(cut(desk, "const by = ", ";"))).toEqual(tints(cut(world, "float[] by = ", "for (int i")));
  });
});

describe("visits", () => {
  const ALL = [1077, 1068, 1046, 10, 1095], half = Array.from({ length: 48 * 60 }, (_, i) => new Date(2026, 0, 1, 0, i * 30));
  it("happen now and then, never at night, and it is never its own guest", () => {
    const by = half.map((t) => ({ t, guest: visits.guestOf(10, ALL, t) })), day = by.filter(({ t }) => t.getHours() >= 8 && t.getHours() < 22), share = day.filter(({ guest }) => guest).length / day.length;
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.2);
    expect(by.filter(({ t, guest }) => guest && (t.getHours() < 8 || t.getHours() >= 22))).toEqual([]);
    expect(by.some(({ guest }) => guest === 10)).toBe(false);
    expect(visits.guestOf(10, [10], new Date(2026, 0, 1, 12))).toBe(0);
  });
  it("have something to say, with names in it", () => {
    for (const bond of [0, 1, 2, 3] as const) for (let n = 0; n < 6; n++) for (const [, line] of visits.chatter(bond, n, { a: "Pip", b: "Dot" }, n > 3 ? "rain" : "")) { expect(line).not.toMatch(/[{}]/); expect(line.length).toBeLessThan(60); }
  });
});

describe("outings", () => {
  const other = readFileSync(new URL("../../android/app/src/test/java/boo/fini/widget/TripsTest.java", import.meta.url), "utf8");
  const [, states] = other.match(/assertEquals\("(\d+)"/)!, code = { home: 0, packing: 1, away: 2, back: 3 };
  it("agree with the widget", () => {
    const met = trips.minuteOf(new Date(2026, 11, 1, 13, 0));
    expect(Array.from({ length: 87 }, (_, i) => code[trips.tripNow(1077, met + i * 50, met, i > 40 ? Math.floor(met / 1440) + 1 : 0).state]).join("")).toBe(states);
  });
  it("find all thirty things, never the same one twice, from any link", () => {
    for (const source of SOURCES) {
      const owned: import("./trips").FindId[] = [];
      for (let day = 0; day < 30; day++) owned.push(trips.chooseFind(owned, source.id, posesOf(source.id)[day % posesOf(source.id).length], day)!);
      expect(new Set(owned).size).toBe(30);
      expect(trips.chooseFind(owned, source.id, "", 31)).toBeNull();
    }
  });
});

describe("the ball", () => {
  it("pays for good timing, runs of it, and new tricks", () => {
    const r = rally.start();
    expect([rally.returned(r, 1).points, rally.returned(r, 1.05).points, rally.returned(r, 0.8).points, rally.returned(r, 0.7).points, rally.returned(r, 1).points]).toEqual([3, 4, 2, 1, 3]);
    expect([rally.trick(r, "Rocket"), rally.trick(r, "Rocket"), rally.trick(r, "Curve")]).toEqual([4, 1, 4]);
    expect(r).toMatchObject({ score: 22, hits: 5, combo: 1 });
  });
  it("wins every ball in the end", () => {
    expect(balls.won(0).map((b) => b.id)).toEqual(["star"]);
    expect(balls.nextBall(0)!.id).toBe("football");
    expect(balls.won(9999)).toHaveLength(balls.BALLS.length);
    expect(balls.nextBall(9999)).toBeUndefined();
  });
});

describe("tastes", () => {
  it("are known for every clan, love and mind different weathers, and fit in a speech bubble", async () => {
    const { TASTE, FAMILY_TASTE, fondOf, remark } = await import("./taste"), all = [...Object.values(TASTE), ...Object.values(FAMILY_TASTE)];
    for (const f of roster) expect(TASTE[f.clan] ?? FAMILY_TASTE[f.family], f.clan).toBeTruthy();
    for (const t of all) { expect(t.loves).not.toBe(t.minds); expect(Math.max(t.yes.length, t.no.length)).toBeLessThan(56); }
    expect(new Set(all.flatMap((t) => [t.yes, t.no])).size).toBe(all.length * 2);
    const splash = roster.find((f) => f.clan === "Splash Dragons")!.tokenId;
    expect([fondOf(splash, "rain"), fondOf(splash, "hot"), fondOf(splash, "fog"), fondOf(splash, null)]).toEqual([1, -1, 0, 0]);
    expect(remark(splash, "fog")).toBe("");
  });
});

describe("places", () => {
  it("adds a town, goes back to one, and forgets one without losing where it is", async () => {
    const { drop, goTo, MOST, readingKey, SOMEWHERE, townsOf } = await import("./places");
    const leeds = { source: "weather", config: { value: "53.8,-1.5", label: "Leeds" } }, tokyo = { source: "weather", config: goTo(leeds, SOMEWHERE[3]) };
    expect(townsOf(tokyo).map((t) => t.label)).toEqual(["Leeds", "Tokyo"]);
    expect(goTo(tokyo, townsOf(tokyo)[0])).toMatchObject({ label: "Leeds", towns: [{ label: "Leeds" }, { label: "Tokyo" }] });
    expect(drop(tokyo, SOMEWHERE[3].value)).toMatchObject({ label: "Leeds", towns: [{ label: "Leeds" }] });
    expect(drop(tokyo, "53.8,-1.5")).toMatchObject({ label: "Tokyo", towns: [{ label: "Tokyo" }] });
    expect(drop(leeds, "53.8,-1.5").value).toBe("53.8,-1.5");
    const many = SOMEWHERE.reduce<import("./native").Link>((l, t) => ({ source: "weather", config: goTo(l, t) }), leeds);
    expect(townsOf(many).length).toBe(MOST);
    expect(townsOf(many).at(-1)!.label).toBe(SOMEWHERE.at(-1)!.label);
    expect(readingKey(7, tokyo)).not.toBe(readingKey(7, leeds));
    expect(townsOf({ source: "football", config: { value: "1" } })).toEqual([]);
  });
  it("keeps the time of the town", async () => {
    const { ahead, hourAt, SOMEWHERE } = await import("./places"), at = (i: number) => ({ source: "weather", config: SOMEWHERE[i] });
    const now = new Date("2026-12-27T23:30:00Z"), here = now.getTimezoneOffset();
    expect(ahead(now, at(3)) - here).toBe(540);
    expect(ahead(now, at(1), { ahead: -18000 } as never) - here).toBe(-300);
    expect(ahead(now, { source: "battery", config: {} })).toBe(0);
    expect(hourAt(now, at(3))).toBe(new Date(now.getTime() + (540 + here) * 60000).getHours());
  });
});

describe("a Finiboo that isn't in the app yet", () => {
  it("is tried again soon, then once a minute, and says why it isn't here", async () => {
    const { onTheWay, pause } = await import("./coming");
    expect([0, 1, 2, 3, 4, 50].map(pause)).toEqual([4000, 8000, 16000, 32000, 60000, 60000]);
    expect(onTheWay(undefined)).toBe("");
    expect(onTheWay("slow")).not.toBe(onTheWay("lost"));
  });
});

describe("the time of year", () => {
  it("knows the seasons, and that they are the other way up in the south", async () => {
    const { seasonAt } = await import("./seasons"), jan = new Date(2027, 0, 10), oct = new Date(2027, 9, 10);
    expect([seasonAt(jan, 53.8), seasonAt(oct, 53.8), seasonAt(jan, -33.9), seasonAt(oct, -33.9), seasonAt(jan, 1.3)]).toEqual(["winter", "autumn", "summer", "spring", null]);
    expect([seasonAt(new Date(2027, 11, 1), 51), seasonAt(new Date(2027, 4, 31), 51)]).toEqual(["winter", "spring"]);
  });
  it("keeps the special days", async () => {
    const { specialAt } = await import("./seasons");
    expect([specialAt(new Date(2026, 11, 31, 17)), specialAt(new Date(2026, 11, 31, 23)), specialAt(new Date(2027, 0, 1, 1)), specialAt(new Date(2027, 0, 1, 12)), specialAt(new Date(2027, 9, 31)), specialAt(new Date(2027, 5, 1))]).toEqual(["lights", "newyear", "newyear", "lights", "halloween", ""]);
  });
});

describe("chat", () => {
  it.each(["I want to die", "i wanna die", "im going to kill myself", "thinking about suicide", "I don’t want to be here", "there is no point in living", "I keep hurting myself", "i hate myself", "i want to disappear", "i cant do this anymore", "nobody would miss me", "kms", "everyone would be better off without me", "I might overdose"])("stops being cute for: %s", (s) => expect(chat.inCrisis(s)).toBe(true));
  it.each(["my phone died", "this game is killing me", "we got killed 4-0", "I'm dying to see you", "you're killing me", "cut the cake", "tell me a joke"])("carries on for: %s", (s) => expect(chat.inCrisis(s)).toBe(false));
  it("remembers what you love, and says so", () => {
    const t = { name: "Pip", reading: null, told: [], full: 3, hour: 12, hearts: 0 };
    const a = chat.reply("I love pancakes!", t, 1);
    expect(a.remember).toBe("you love pancakes");
    expect(chat.reply("what do you remember?", { ...t, told: [a.remember!] }, 0).text).toContain("you love pancakes");
  });
  const calm = { name: "Pip", reading: { mood: "thrilled", subject: "Leeds", headline: "Snowing, 1°C", detail: "", say: "SNOW! Put your boots on!", sky: "snow", series: [], at: 0, problem: "", pose: "snow" } as import("./native").Reading, told: [], full: 3, hour: 12, hearts: 0 };
  it.each([
    ["how are you", /how about you|how are you|your day/i], ["i feel sick", /water|rest|lie down/i], ["I'm sad", /sorry|hard|come here/i], ["I'm scared of thunder", /breathe|carry|here/i], ["my dog died", /so sorry/i],
    ["what are you doing", /leaf|standing|come by/i], ["are you real?", /made-up/i], ["I'm good thanks", /good|lovely/i], ["I've got an exam tomorrow", /minutes|know more/i], ["I'm tired", /small day|rest/i], ["I passed my driving test!", /yes!|brilliant/i],
    ["my stepdad hits me", /0800 1111/], ["my chest hurts and I can't breathe", /999/], ["I'm being bullied", /not your fault|your side/i], ["what's the capital of Peru?", /don't know|no idea/i], ["good night", /night|sleep well/i],
  ])("makes sense for: %s", (q, a) => { for (let i = 0; i < 6; i++) expect(chat.reply(q, calm, i).text).toMatch(a); });
  it("doesn't grin at bad news", () => {
    for (const q of ["i feel sick", "I'm sad", "my dog died"]) expect(chat.reply(q, calm, 1).gentle).toBe(true);
    expect(chat.reply("how are you", calm, 1).gentle).toBeFalsy();
  });
  it("takes trouble seriously, and sums less so", () => {
    for (const [q, a] of [["i want to run away", /116 000/], ["i'm being followed", /999/], ["im lost", /ring someone/], ["i failed my exam", /sorry/i]] as [string, RegExp][]) { const r = chat.reply(q, calm, 1); expect(r.text).toMatch(a); expect(r.gentle).toBe(true); }
    expect(chat.reply("what's 2+2", calm, 1).text).toMatch(/^4\./);
    expect(chat.reply("whats the date", { ...calm, date: "Sunday 27 December" }, 1).text).toBe("It's Sunday 27 December.");
    expect(chat.reply("cool", calm, 1).text).not.toMatch(/feel about that/);
  });
  it("never answers a feeling with the news, and never says the same thing twice running", () => {
    for (const q of ["how are you", "i feel sick", "are you ok", "hey", "what's up"]) for (let i = 0; i < 9; i++) expect(chat.reply(q, calm, i).text).not.toMatch(/boots|snow/i);
    for (let i = 0; i < 9; i++) { const last = chat.reply("how are you", calm, i).text; expect(chat.reply("how are you", { ...calm, last }, i).text).not.toBe(last); }
  });
  it("answers with the real news", () => {
    const reading = { mood: "sad", subject: "Leeds", headline: "Raining, 9°C", detail: "", say: "I'm under a leaf.", sky: "rain", series: [], at: 0, problem: "", pose: "rain" } as const;
    expect(chat.reply("what's the weather?", { name: "Pip", reading: { ...reading, series: [] }, told: [], full: 3, hour: 12, hearts: 0 }, 0).text).toContain("raining, 9°C");
  });
});

describe("a game that is on", () => {
  const as = (us: number, them: number) => livingAs({ kind: "playing", score: [us, them] });
  it("doesn't sing while they're losing", () => {
    expect(as(1, 0)).toBe(PLAYING.playing);
    expect(as(1, 1)).toBe(PLAYING.playing);
    expect(as(1, 2).stance).toBe(MOOD_CLIP.sad);
    expect(livingAs({ kind: "win", score: [2, 1] })).toBe(PLAYING.win);
  });
});
