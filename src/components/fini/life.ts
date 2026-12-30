/** What a Finiboo's link means for the place it lives in, in the words the app's scene understands (widget/web/src/HomeScene). */
import type { Mood } from "../../../widget/web/src/native";
import type { Pose } from "../../../widget/web/src/props";
import { isSoul, type Soul } from "../three/soul/states";
import type { Game } from "../three/football/days";
import type { LinkedMood } from "../../hooks/useLinkedMood";
import type { FiniLiveMood } from "../../lib/finiMood";
import type { WeatherKind } from "../../lib/weather";

export type Life = { mood: Mood; source: string; sky: string; pose?: Pose | Soul; game?: Game; /** Prices, for the garden. */ series?: number[]; sleep: "" | "night" | "morning" };

const MOOD: Record<FiniLiveMood, Mood> = { happy: "happy", neutral: "calm", sad: "sad", angry: "sad", sick: "poorly" };
const SKY: Record<WeatherKind, string> = {
  clear: "clear", "clear-night": "clear", partly: "cloud", grey: "cloud", fog: "fog", drizzle: "rain", rain: "rain", downpour: "rain", ice: "rain",
  storm: "storm", hail: "storm", snow: "snow", "heavy-snow": "snow", wind: "wind", hot: "hot", frost: "frost",
};
type News = Pick<LinkedMood, "mood" | "sourceId" | "weather" | "football" | "game" | "headline"> & Partial<Pick<LinkedMood, "reading">>;

/** What the rest of the links look like from outside: the pose for each kind of day. The scene decides what each of them is. */
const POSE_OF: Record<string, string> = { moon: "moon", lights: "lights", sea: "sea", ground: "ground", station: "station", wonder: "love", bigday: "wait" };
function poseOf(news: News): Soul | undefined {
  const kind = news.reading?.kind, name = news.sourceId === "game" ? `battle${{ happy: "winning", sad: "losing" }[news.mood as string] ?? "even"}` : kind === "grave" ? kind : `${POSE_OF[news.sourceId ?? ""] ?? ""}${kind ?? ""}`;
  return isSoul(name) ? name : undefined;
}

/** `hour` is yours, not its town's: it sleeps when you do, and wakes when you look in. `woken`: it has been up already this morning. */
export function lifeOf(news: News, { hour, tired, woken }: { hour: number; tired: boolean; woken: boolean }): Life {
  const sleep = hour >= 23 || hour < 5 ? "night" : hour < 11 && !woken ? "morning" : "";
  const mood = tired ? "sleepy" : MOOD[news.mood];
  if (news.sourceId === "weather" && news.weather) return { mood, source: "weather", sky: SKY[news.weather], sleep };
  // An old result shouldn't keep it sad for a week.
  if (news.football && news.game) return { mood: !tired && (news.game.kind === "match" || news.game.kind === "rest") ? "calm" : mood, source: "football", sky: "", pose: news.game.kind, game: news.game, sleep };
  if ((news.sourceId === "company" || news.sourceId === "coin" || news.sourceId === "chips") && news.reading?.series) return { mood, source: "company", sky: "", pose: news.reading.pose, series: news.reading.series, sleep };
  if (news.sourceId === "sports") {
    const said = news.headline ?? "", pose: Pose = / beat /i.test(said) ? "win" : / lost to /i.test(said) ? "loss" : "match";
    return { mood, source: "daylight", sky: "", pose, sleep };
  }
  // Nothing says otherwise, so it is out enjoying a clear day or the stars, as at the top of the home page. Bedtime isn't a sad thing.
  return { mood: tired ? "sleepy" : news.sourceId === "game" ? mood : "happy", source: "weather", sky: "clear", pose: poseOf(news), sleep };
}
