/** Made-up readings, for looking at the app in a browser. Skip ahead in time and the news changes. */
import { clock } from "./clock";
import type { Football, Game } from "../../../src/components/three/football/days";
import { FACTS, type Sport } from "../../../src/components/three/football/sports";
import type { Config, Reading } from "./native";
import { SOMEWHERE } from "./places";

const album = new Map<string, string[]>();
/** The pretend phone around the app (Desk.tsx): its widget, and the pictures taken for it. */
export const desk = {
  on: false, widgets: 1, shown: 0, /** The town the widget has been sent to. */ town: "", menu: -1, fini: 0, panel: "",
  /** Who the app is showing, and the weather or the kind of money or football day picked beside the phone. */
  looking: 0, sky: "", market: "", /** Or of football day. */ match: "", /** And what is played. */ sport: "soccer" as Sport,
  changed: () => {}, pinned: () => {},
  keep(fini: number, pose: string, i: number, data: string) {
    const all = album.get(`${fini}/${pose}`) ?? [];
    all[i] = `data:image/webp;base64,${data}`;
    album.set(`${fini}/${pose}`, all);
    desk.changed();
  },
  count: (fini: number, pose: string) => album.get(`${fini}/${pose}`)?.length ?? 0,
  any(fini: number) { for (const [k, all] of album) if (k.startsWith(`${fini}/`)) return all; },
  /** A pose's pictures, once they have all been taken. */
  frames(fini: number, pose: string) { const all = album.get(`${fini}/${pose}`); return all && all.length >= (fini ? 8 : 1) ? all : undefined; },
};

type News = Partial<Reading>;
const DAILY: Record<string, News[]> = {
  weather: [
    { mood: "happy", pose: "rain", subject: "Leeds", headline: "Raining, 9°C", detail: "Tomorrow: clear, 11°C", say: "It's raining! I found a leaf AND a puddle!", sky: "rain" },
    { mood: "happy", pose: "sun", subject: "Leeds", headline: "Clear, 19°C", detail: "Tomorrow: raining, 9°C", say: "What a sky! Everybody out!", sky: "clear" },
    { mood: "calm", pose: "rain", subject: "Leeds", headline: "Raining, 8°C", detail: "Tomorrow: clear, 14°C", say: "Rain, day 6. Even my ears are wrinkly.", sky: "rain", spell: "long" },
    { mood: "thrilled", pose: "sun", subject: "Leeds", headline: "Clear, 14°C", detail: "Tomorrow: snowing, 1°C", say: "SUN! After 6 days of rain! EVERYBODY OUT!", sky: "clear", spell: "rainbow" },
    { mood: "thrilled", pose: "snow", subject: "Leeds", headline: "Snowing, 1°C", detail: "Tomorrow: stormy, 7°C", say: "The first snow! It's here! Boots! BOOTS!", sky: "snow", spell: "first" },
    { mood: "poorly", pose: "storm", subject: "Leeds", headline: "Stormy, 7°C", detail: "Tomorrow: foggy, 6°C", say: "There's a storm. Hold my paw.", sky: "storm" },
    { mood: "calm", pose: "fog", subject: "Leeds", headline: "Foggy, 6°C", detail: "Tomorrow: raining, 9°C", say: "I can't see my own feet.", sky: "fog" },
  ],
  company: [
    { mood: "happy", pose: "up", subject: "Example", headline: "Up 1.4% today", detail: "£3.80 a share", say: "It's growing! I've been watering it.", series: [3, 3.2, 3.1, 3.5, 3.4, 3.7, 3.8] },
    { mood: "sad", pose: "down", subject: "Example", headline: "Down 1.9% today", detail: "£3.73 a share", say: "It went down a bit. I'm holding its head up.", series: [3.9, 3.8, 3.85, 3.8, 3.78, 3.75, 3.73] },
  ],
  coin: [
    { mood: "happy", pose: "up", subject: "Bitcoin", headline: "Up 2.1% since yesterday", detail: "One costs $1,021.00", say: "It's growing! I've been watering it.", series: [960, 985, 970, 990, 1005, 1000, 1021] },
    { mood: "poorly", pose: "bigdown", subject: "Bitcoin", headline: "Down 7.4% since yesterday", detail: "One costs $945.50", say: "It's all blowing about. I'm holding on to our flower.", series: [985, 970, 990, 1005, 1000, 1021, 945.5] },
  ],
  investments: [
    { mood: "thrilled", pose: "bigup", subject: "Your investments", headline: "Up 3.6% today", detail: "Biggest move: Example, up 5.0%", say: "Look at it GO! It's taller than me!", series: [90, 92, 91, 97, 99, 98, 104] },
    { mood: "calm", pose: "level", subject: "Your investments", headline: "Level today", detail: "Biggest move: Example, up 0.2%", say: "Nothing's happening. I quite like that.", series: [104, 103.8, 104, 104.1, 103.9, 104, 104.1] },
  ],
  steam: [{ mood: "happy", pose: "game", subject: "Player", headline: "11 hours in two weeks", detail: "Sample Quest: 31 of 49 achievements", say: "One more go. Then bed. Then one more go." }],
  chess: [
    { mood: "happy", pose: "checkmate", subject: "Player", headline: "Won 6, lost 4", detail: "Rapid rating 903", say: "Checkmate! I love that word.", series: [870, 880, 875, 890, 903] },
    { mood: "calm", pose: "chess", subject: "Player", headline: "Won 4, lost 6", detail: "Rapid rating 888", say: "I'm thinking. It looks like napping.", series: [870, 880, 875, 903, 888] },
  ],
  battery: [
    { mood: "sleepy", pose: "flat", subject: "Your phone", headline: "24% battery", detail: "Running on its own", say: "Getting sleepy. Got a cable?" },
    { mood: "happy", pose: "plugged", subject: "Your phone", headline: "61% battery", detail: "Charging", say: "Mmm. Electric soup." },
  ],
  countdown: [
    { mood: "happy", pose: "balloon", headline: "12 sleeps to go", detail: "Friday 8 January", say: "I'm counting on my toes. I ran out." },
    { mood: "thrilled", pose: "packed", headline: "2 sleeps to go", detail: "Friday 8 January", say: "I've packed. It's all socks." },
    { mood: "thrilled", pose: "cake", headline: "It's today!", detail: "Friday 8 January", say: "IT'S TODAY! It's actually today!" },
  ],
};
export const LEEDS = "53.79648,-1.54785";
/** Weathers to pick from, beside the phone, when the real one won't do. */
export const SKIES: Record<string, News> = {
  Rain: { mood: "happy", pose: "rain", headline: "Raining, 9°C", say: "It's raining! I found a leaf AND a puddle!", sky: "rain" },
  Clear: { mood: "happy", pose: "sun", headline: "Clear, 19°C", say: "What a sky! Everybody out!", sky: "clear" },
  Snow: { mood: "thrilled", pose: "snow", headline: "Snowing, 1°C", say: "SNOW! Put your boots on!", sky: "snow" },
  Wind: { mood: "happy", pose: "wind", headline: "Windy, 13°C", say: "Hold on to your hat! And your sandwiches!", sky: "wind" },
  Fog: { mood: "calm", pose: "fog", headline: "Foggy, 6°C", say: "Hello? Is that you, or a bush?", sky: "fog" },
  Storm: { mood: "poorly", pose: "storm", headline: "Stormy, 7°C", say: "There's a storm. Hold my paw.", sky: "storm" },
  Hot: { mood: "calm", pose: "hot", headline: "Clear, 33°C", say: "Too hot. I am mostly soup.", sky: "hot" },
  Frost: { mood: "calm", pose: "cold", headline: "Clear, -4°C", say: "It's freezing. Can I live in your sleeve?", sky: "frost" },
  "Tornado warning": { mood: "poorly", pose: "storm", headline: "Tornado warning", detail: "Until 18:45. Follow the National Weather Service.", say: "This one's real. Please listen to the weather service, not to me.", sky: "tornado", warn: true },
  "Day 6 of rain": { mood: "calm", pose: "rain", headline: "Raining, 8°C", say: "Rain, day 6. Even my ears are wrinkly.", sky: "rain", spell: "long" },
  "Sun at last": { mood: "thrilled", pose: "sun", headline: "Clear, 14°C", say: "SUN! After 6 days of rain! EVERYBODY OUT!", sky: "clear", spell: "rainbow" },
  "Day 9 of sun": { mood: "calm", pose: "sun", headline: "Clear, 27°C", say: "Sun, day 9. I am mostly toast.", sky: "clear", spell: "long" },
  "Rain at last": { mood: "thrilled", pose: "rain", headline: "Raining, 16°C", say: "RAIN! At last! The flowers are cheering!", sky: "rain", spell: "over" },
};
/** Kinds of day for money, beside the phone. The last is today; the words are the ones in Sources.java. */
const MONTH = [88, 90, 89, 92, 91, 94, 93, 95, 94, 96, 95, 97, 96, 98, 97], owned = (mood: Reading["mood"], pose: string, headline: string, say: string, week: number[]): News => ({ mood, pose, headline, say, subject: "Your investments", detail: "Biggest move: Example", series: [...MONTH, ...week] });
export const MARKETS: Record<string, News> = {
  "Way up": owned("thrilled", "bigup", "Up 3.6% today", "Look at it GO! It's taller than me!", [96, 98, 97, 99, 98, 100, 103.6]),
  Up: owned("happy", "up", "Up 1.0% today", "It's growing! I've been watering it.", [96, 98, 97, 99, 98, 100, 101]),
  Level: owned("calm", "level", "Flat today", "Nothing's happening. I quite like that.", [97.2, 97, 97.3, 97.1, 97.2, 97.3, 97.3]),
  Down: owned("sad", "down", "Down 1.3% today", "It went down a bit. I'm holding its head up.", [98, 97, 99, 98, 99, 98, 96.7]),
  "Way down": owned("poorly", "bigdown", "Down 3.4% today", "It's all blowing about. I'm holding on to our flower.", [98, 97, 99, 98, 99, 98, 94.7]),
  "A huge loss": owned("poorly", "tears", "Down 8.2% today", "That was a big one. I had a little cry. Sit with me a minute?", [98, 97, 99, 98, 99, 98, 90]),
  "Up at last": owned("happy", "rebound", "Up 1.5% today", "It's UP again! After 5 days of down!", [99, 97, 95.5, 94, 93, 92, 93.4]),
  "All over the place": owned("calm", "swing", "Down 1.9% today", "Up, down, up, down. I feel a bit seasick.", [98, 102, 97, 103, 96, 102, 100]),
  "Market shut": owned("calm", "shut", "Up 1.0% on Friday", "The market's shut. The flowers are having a lie-in.", [96, 98, 97, 99, 98, 100, 101]),
};
/** Kinds of day for football. No real team: the words are the ones in Sources.java, and so is what the scoreboard is told. */
const played = (kind: Football, mood: Reading["mood"], foe: string, headline: string, detail: string, say: string, form: string, score: [number, number] | null, kick: number, sleeps: number): News => {
  const at = (days: number, hour = 15) => { const d = clock(); d.setHours(hour, 0, 0, 0); return d.getTime() + days * 86_400_000; };
  const game: Game = { kind, us: "Example FC", foe, home: true, score, kick: kick === 9 ? 0 : at(kick), next: sleeps < 0 ? 0 : at(sleeps), sleeps, form, colours: ["#2f6bd8", "#ffd84d"] };
  return { mood, pose: kind, headline, detail, say, subject: "Example FC", game };
};
export const GAMES: Record<string, News> = {
  "Match day": played("matchday", "thrilled", "Test United", "Test United today", "Kick-off 15:00", "IT'S TODAY! I've been ready since Tuesday!", "WDLWW", null, 0, 0),
  "Playing now": played("playing", "happy", "Test United", "Playing Test United now", "Score at full time", "I can't look. Tell me. No, don't.", "WDLWW", null, 0, 0),
  "Big win": played("bigwin", "thrilled", "Sample Town", "Beat Sample Town 4-0", "Next: Test United, Wed 30 Dec", "FOUR! I've lost my voice and one sock!", "DLWWW", [4, 0], 0, 3),
  Win: played("win", "happy", "Test United", "Beat Test United 2-1", "Next: Sample Rovers, Sat 2 Jan", "We WON! I'm doing a lap of the garden!", "DLWWW", [2, 1], 0, 6),
  Draw: played("draw", "calm", "Sample City", "Drew with Sample City 1-1", "Next: Sample Rovers, Sat 2 Jan", "One each. Everyone gets half a biscuit.", "LWWWD", [1, 1], 0, 6),
  Loss: played("loss", "sad", "Sample Rovers", "Lost to Sample Rovers 0-1", "Next: Sample Town, Sat 9 Jan", "We lost. I'd like a biscuit and a sit down.", "WWWDL", [0, 1], 0, 6),
  "Big loss": played("bigloss", "poorly", "Sample Rovers", "Lost to Sample Rovers 0-5", "Next: Sample Town, Sat 9 Jan", "We don't talk about it. I'm staying to clap them off.", "WWDLL", [0, 5], 0, 6),
  "Between games": played("match", "calm", "Test United", "Next: Test United", "Sat 2 Jan, 15:00", "I'm knitting. It's going to be very long.", "WDLWW", null, 4, 4),
  "Summer break": played("rest", "calm", "", "No games just now", "See you next season", "Just me and the ball. It's a good listener.", "WDLWW", null, 9, -1),
};
/** The same made-up day, in another sport: its own scores and words. */
const SCORES: Record<Exclude<Sport, "soccer">, Record<string, [number, number]>> = {
  gridiron: { bigwin: [38, 10], win: [24, 20], draw: [20, 20], loss: [17, 21], bigloss: [3, 34] }, basketball: { bigwin: [128, 97], win: [112, 108], draw: [99, 99], loss: [101, 106], bigloss: [88, 121] },
  baseball: { bigwin: [9, 1], win: [4, 3], draw: [3, 3], loss: [2, 5], bigloss: [0, 11] }, hockey: { bigwin: [6, 1], win: [3, 2], draw: [2, 2], loss: [2, 3], bigloss: [0, 6] },
};
export function inSport(n: News, sport: Sport): News {
  if (sport === "soccer" || !n.game) return n;
  const { game } = n, now = SCORES[sport][game.kind], old = game.score?.join("-");
  return { ...n, headline: n.headline!.replace(old ?? " ", now?.join("-") ?? " "), detail: n.detail!.replace("Kick-off", FACTS[sport].begins).replace("Score at full time", "Score when it's over"), say: n.say!.replace("FOUR!", `By ${now ? now[0] - now[1] : 0}!`), game: { ...game, sport, score: now ?? null } };
}
function daylight(h: number): News {
  if (h >= 6 && h < 11) return { mood: "happy", pose: "morning", headline: "Good morning", say: "You're up! I'm up! Let's do something!" };
  if (h >= 11 && h < 17) return { mood: "happy", pose: "sun", headline: "Good afternoon", say: "I found a warm patch. Come and sit." };
  if (h >= 17 && h < 21) return { mood: "calm", pose: "evening", headline: "Good evening", say: "Evening. My favourite bit." };
  return { mood: "sleepy", pose: "asleep", headline: "Sleepy time", say: h >= 21 ? "I'm not tired. You're ti... zzz" : "Why are we awake?" };
}
let began = 0;
/** The first one in each list, then the next each half hour. */
export function news(source: string, config: Config): News {
  const t = clock(), slot = Math.floor(t.getTime() / 1_800_000), all = DAILY[source];
  began ||= slot;
  if (source === "weather" && SKIES[desk.sky]) return { subject: config?.label || "Leeds", detail: "", ...SKIES[desk.sky] };
  if (source === "investments" && MARKETS[desk.market]) return MARKETS[desk.market];
  if (source === "football") return inSport(GAMES[desk.match] ?? Object.values(GAMES)[(slot - began) % 9], config?.sport ?? desk.sport);
  if (!all) return { subject: "Day and night", ...daylight(t.getHours()) };
  return { ...(source === "countdown" ? { subject: config?.label || "The big day" } : {}), ...all[(slot - began) % all.length] };
}

/** A first visit starts with a few Finis already at home, so there is a widget to see straight away. */
export function begin() {
  if (localStorage.getItem("fini")) { if (!JSON.parse(localStorage.getItem("fini")!).favourite) desk.widgets = 0; return; }
  const t = clock(), minute = Math.floor(t.getTime() / 60_000) - t.getTimezoneOffset(), finis = [1077, 1068, 1046, 1095, 1003], links = ["weather", "football", "investments", "countdown", "chess"];
  localStorage.setItem("fini", JSON.stringify({ adult: true, finis, favourite: finis[0], met: minute - 3 * 1440, unwrapped: Math.floor(minute / 1440), finds: ["pond"], out: [], links: Object.fromEntries(finis.map((id, i) => [id, { source: links[i], config: { ...(i === 0 ? { towns: [{ value: LEEDS, label: "Leeds" }, ...SOMEWHERE.filter((t) => /York|Tokyo|Sydney/.test(t.label))] } : {}), value: i === 0 ? LEEDS : "1", label: i === 3 ? "The big day" : "Leeds" } }])) }));
}
