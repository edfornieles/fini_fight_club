/** Everything you can put inside a Finiboo: what it is called, how its sky looks, and what has to be asked first. The readings are in
 *  lib/moodSources.ts and lib/moreSources.ts, the little worlds in Things.tsx. To take one away, set `off`. */
import { findTowns } from "../../lib/forecast";
import { moodSourceById } from "../../lib/moodSources";
import { tooHeavy } from "../../lib/tooHeavy";
import type { WeatherKind } from "../../lib/weather";
import type { Sport } from "../three/football/sports";

export type Choice = { label: string; detail?: string; config: Record<string, string> };
/** Top of the sky, middle, low down, its light, and the sparks it is made of. */
export type Sky = [top: string, mid: string, low: string, glow: string, spark: string];
export type Soul = {
  id: string; name: string; /** As in "Link Fatty and ___". */ it: string; line: string;
  /** What the Finiboo wants to know while it is looking at it. */ wants: string;
  sky: Sky;
  ask?: { question: string; hint: string; popular: Choice[]; find?: (q: string) => Promise<Choice[]>; /** Words for an empty search. */ none?: string };
  off?: boolean;
};

const json = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
const town = (label: string, detail: string, at: string): Choice => ({ label, detail, config: { city: label, at } });
const beach = (label: string, detail: string, at: string): Choice => ({ label, detail, config: { beach: label, at } });
const firm = (label: string, symbol: string): Choice => ({ label, config: { symbol, name: label } });
const money = (label: string, coin: string): Choice => ({ label, config: { coin, name: label } });
const page = (label: string, title = label): Choice => ({ label, config: { page: title } });

/** Well-known ones only. There is no search, so nobody finds a coin that was made up last week to be sold to them. */
const COINS = [money("Bitcoin", "bitcoin"), money("Ethereum", "ethereum"), money("Solana", "solana"), money("Dogecoin", "dogecoin"), money("Litecoin", "litecoin"), money("Cardano", "cardano"), money("XRP", "ripple"), money("Chainlink", "chainlink")];

const ALL: Soul[] = [
  { id: "moon", name: "The Moon", it: "the Moon", line: "Grows, shrinks, and drags the sea about.", wants: "Is it heavy?", sky: ["#0c1138", "#33418f", "#a9b4ee", "#fff3cf", "#fff8e2"] },
  { id: "weather", name: "The weather", it: "the weather", line: "The real sky over any town on Earth.", wants: "Will I get wet? I don't mind.", sky: ["#2f7fe0", "#7cc6ff", "#fff0c9", "#ffe58a", "#ffffff"],
    ask: { question: "Whose sky?", hint: "Any town or city", none: "I can't find that town.", find: async (q) => (await findTowns(q)).map((t) => town(t.name, t.where, t.at)), popular: [town("London", "", "51.507,-0.128"), town("Tokyo", "", "35.690,139.692"), town("New York", "", "40.714,-74.006"), town("Reykjavík", "", "64.135,-21.895"), town("Lagos", "", "6.454,3.395"), town("Sydney", "", "-33.868,151.207")] } },
  // Off since 28 Dec 2026: Wikipedia's counts come a day late and nothing in them is ever sad. Finiboos already linked to a page keep it.
  { id: "wonder", off: true, name: "Anything you love", it: "it", line: "A band, a game, an animal, a black hole. It feels it when the world is thinking about it.", wants: "Anything? ANYTHING?", sky: ["#3b1a6e", "#a24bd6", "#ffc4e6", "#ffd9f6", "#ffe066"],
    ask: { question: "What do you love?", hint: "Anything at all", none: "I can't find that, or it's too heavy for me.", popular: [page("Minecraft"), page("Taylor Swift"), page("Octopus"), page("Studio Ghibli"), page("Black holes", "Black hole"), page("Formula One"), page("Pizza"), page("BTS")],
      find: async (q) => {
        const r = await json(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=prefixsearch&gpssearch=${encodeURIComponent(q)}&gpslimit=10&prop=description|pageprops&ppprop=disambiguation&redirects=1`);
        return (Object.values(r?.query?.pages ?? {}) as any[]).filter((p) => !p.pageprops && !tooHeavy(p.title, p.description)).sort((a, b) => a.index - b.index).slice(0, 6).map((p) => ({ label: p.title, detail: p.description, config: { page: p.title } }));
      } } },
  { id: "sports", name: "A team", it: "the team", line: "Every win. Every loss. Every referee.", wants: "Do I get a scarf?", sky: ["#0d4a3c", "#2f9d63", "#d8f5b0", "#fff6c9", "#ffffff"],
    ask: { question: "Which team?", hint: "Football, NBA, NFL, NHL, MLB", none: "I can't find that team.", popular: ["Arsenal", "Liverpool", "Manchester City", "Celtic", "Barcelona", "Los Angeles Lakers", "Kansas City Chiefs"].map((team) => ({ label: team, config: { team } })),
      find: async (q) => (await moodSourceById("sports")!.fields[0].suggest!(q)).map((s) => ({ label: s.value, detail: s.detail, config: { team: s.value } })) } },
  { id: "lights", name: "The northern lights", it: "the northern lights", line: "Storms on the Sun, felt here two days later.", wants: "Will it tickle?", sky: ["#04122e", "#0b4a5e", "#2fbf94", "#7dffc8", "#d49bff"] },
  { id: "company", name: "A company", it: "the company", line: "Millions of people, one wobbly line.", wants: "Do they have a canteen?", sky: ["#1f7a6d", "#6fcf97", "#fff2b8", "#fff0a8", "#ff9ec4"],
    ask: { question: "Which company?", hint: "Any company with shares", none: "I can't find that one. Some companies don't have shares.", popular: [firm("Nintendo", "7974.T"), firm("Apple", "AAPL"), firm("Disney", "DIS"), firm("Spotify", "SPOT"), firm("Nike", "NKE"), firm("Roblox", "RBLX"), firm("Netflix", "NFLX"), firm("Greggs", "GRG.L")],
      find: async (q) => (((await json(`/api/company?q=${encodeURIComponent(q)}`))?.found ?? []) as any[]).map((c) => ({ label: c.name, detail: `${c.symbol} ${c.where}`.trim(), config: { symbol: c.symbol, name: c.name } })) } },
  { id: "sea", name: "The sea", it: "the sea", line: "The real waves at a beach you like, right now.", wants: "Can I swim? Can you?", sky: ["#0b3f7a", "#1f9ec4", "#c9f4e6", "#d2fff2", "#ffffff"],
    ask: { question: "Which beach?", hint: "Any town by the sea", none: "I can't find that beach.", find: async (q) => (await findTowns(q)).map((t) => beach(t.name, t.where, t.at)), popular: [beach("Newquay", "Cornwall", "50.420,-5.110"), beach("Brighton", "England", "50.800,-0.140"), beach("Nazaré", "Portugal", "39.605,-9.085"), beach("Bondi Beach", "Sydney", "-33.895,151.285"), beach("Malibu", "California", "34.020,-118.690"), beach("Waikiki", "Hawaii", "21.265,-157.835")] } },
  { id: "station", name: "The space station", it: "the space station", line: "Sixteen sunrises a day, and people inside.", wants: "Who's driving?", sky: ["#02040f", "#141d4d", "#5b7bff", "#bcd4ff", "#ffffff"] },
  { id: "coin", name: "A coin", it: "the coin", line: "Never sleeps. Never sits still. Good luck.", wants: "Is it chocolate?", sky: ["#5a2a0c", "#d98324", "#ffe9a6", "#ffe07a", "#ffd23f"], ask: { question: "Which coin?", hint: "", popular: COINS } },
  { id: "ground", name: "The ground", it: "the ground", line: "Every big earthquake on the planet, as it happens.", wants: "Is it ticklish?", sky: ["#33141c", "#a4462f", "#ffcf9e", "#ffb46b", "#ff7a3c"] },
  { id: "bigday", name: "A day you can't wait for", it: "the big day", line: "A birthday, a gig, the last exam. It counts down and gets worse at hiding it.", wants: "How many sleeps?", sky: ["#7a1f5c", "#ff6f91", "#ffe1c2", "#ffe9a8", "#8be0ff"], ask: { question: "What are we waiting for?", hint: "", popular: [] } },
  { id: "game", name: "Our battles", it: "our battles", line: "Every cup you've fought together.", wants: "All of them? Even that one?", sky: ["#3a1560", "#e0563f", "#ffd98c", "#ffd95f", "#ff8f6b"] },
];
export const SOULS = ALL.filter((s) => !s.off);

/** The weather's sky is the town's own: night over there is night here. A plain bright day keeps the usual one. */
const NIGHT: Sky = ["#0b1440", "#2f4596", "#b4c1f2", "#fff3cf", "#fff8e2"], GREY: Sky = ["#3d5680", "#7f9dc4", "#dfe8f5", "#e3efff", "#ffffff"];
const DARK: Sky = ["#1d2547", "#4b5a8c", "#c2cbe8", "#fff0a8", "#ffffff"], WHITE: Sky = ["#4a6fa8", "#a3c4e8", "#f2f7ff", "#ffffff", "#ffffff"];
const OVER: Partial<Record<WeatherKind, Sky>> = { "clear-night": NIGHT, grey: GREY, fog: GREY, drizzle: GREY, rain: GREY, ice: GREY, downpour: DARK, storm: DARK, hail: DARK, snow: WHITE, "heavy-snow": WHITE };
/** A team's is what it plays on: grass, a wooden floor, an evening under lights, a summer afternoon, ice. */
const PLAYED: Partial<Record<Sport, Sky>> = { basketball: ["#5b2414", "#d9772f", "#ffe2b0", "#ffe7b8", "#fff3d6"], gridiron: ["#122a4d", "#2f6f8f", "#cfe9b8", "#fff6c9", "#ffffff"], baseball: ["#1f63b8", "#79bdf2", "#f3e2b4", "#fff6c9", "#ffffff"], hockey: ["#12386b", "#5aa7dc", "#eaf8ff", "#ffffff", "#dff4ff"] };
export const under = (soul: Soul, weather?: WeatherKind, sport?: Sport): Soul => { const sky = soul.id === "weather" ? weather && OVER[weather] : soul.id === "sports" && sport && PLAYED[sport]; return sky ? { ...soul, sky } : soul; };
