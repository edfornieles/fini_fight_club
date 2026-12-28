/** The things a Fini can be linked to, as the app asks about them. Sources.java does the looking. */
import type { Config } from "./native";
import { type Pose, withBall } from "./props";

export type Source = {
  id: string; icon: string; name: string; blurb: string;
  ask?: string; hint?: string; kind?: "search" | "text" | "date" | "holdings" | "pick"; note?: string;
  /** Whose data it is, and where they are. */ by?: [string, string]; /** All there is to pick from. */ picks?: { value: string; label: string }[];
};
/** The same eight as on the website, by the names fini.boo/api/coin knows them by. Only ever a price to feel: nothing here buys, holds or advises. */
const COINS = Object.entries({ Bitcoin: "bitcoin", Ethereum: "ethereum", Solana: "solana", Dogecoin: "dogecoin", Litecoin: "litecoin", Cardano: "cardano", XRP: "ripple", Chainlink: "chainlink" }).map(([label, value]) => ({ value, label }));
export const SOURCES: Source[] = [
  { id: "weather", icon: "🌦️", name: "Weather", blurb: "Real rain, real sun", ask: "Which town or city?", hint: "Leeds, Tokyo, Lisbon…", kind: "search", note: "Not a warning service.", by: ["Data from MET Norway", "https://www.met.no/en"] },
  { id: "football", icon: "🏟️", name: "My team", blurb: "Football or basketball", ask: "Which team?", hint: "Arsenal, Lakers…", kind: "search", by: ["Data by SportScore", "https://sportscore.com/"] },
  { id: "company", icon: "🏢", name: "A company", blurb: "One share price", ask: "Which company?", hint: "Tesco, Nintendo…", kind: "search", note: "Prices can be 15 minutes behind." },
  { id: "coin", icon: "🪙", name: "A coin", blurb: "What one coin costs", ask: "Which coin?", kind: "pick", picks: COINS, note: "Prices can be a few minutes behind, and are not advice.", by: ["Data provided by CoinLore", "https://www.coinlore.com/"] },
  { id: "investments", icon: "🌱", name: "Investments", blurb: "Everything you own", ask: "What do you own?", hint: "Search for a share or fund", kind: "holdings", note: "What you own stays on this phone. Not financial advice." },
  { id: "steam", icon: "🎮", name: "Steam", blurb: "Hours and achievements", ask: "Your Steam name?", hint: "Profile link or custom name", kind: "text", note: "Your Steam profile and game details need to be public." },
  { id: "chess", icon: "♟️", name: "Chess", blurb: "Your Chess.com games", ask: "Your Chess.com name?", hint: "Username", kind: "text" },
  { id: "countdown", icon: "🎈", name: "Countdown", blurb: "Sleeps until something good", ask: "What are we waiting for?", hint: "Holiday, birthday, payday…", kind: "date" },
  { id: "battery", icon: "🔋", name: "Battery", blurb: "Gets sleepy as it runs down" },
  { id: "daylight", icon: "🌙", name: "Day and night", blurb: "Up with the sun, off to bed" },
];
/** The page inside the app for Google Play offers only what we may use in a store: no prices, Steam or Chess.com yet. Coins can join them once the first version is out and fini.boo/api/coin is live. */
declare const __STORE__: boolean;
export const STORE = __STORE__, IN_STORE = ["weather", "football", "countdown", "battery", "daylight"];
export const OFFERED = STORE ? SOURCES.filter((s) => IN_STORE.includes(s.id)) : SOURCES;
export const sourceOf = (id: string) => SOURCES.find((s) => s.id === id) ?? SOURCES[SOURCES.length - 1];
export const about = (id: string, c: Config) => (id === "investments" ? `${c.holdings?.length ?? 0} things you own` : c.label || (id === "steam" || id === "chess" ? c.value : "") || sourceOf(id).blurb);

/** Every pose a link can lead to: only these need photographing. Sources.java picks one of them each time it looks. */
const POSES_OF: Record<string, Pose[]> = {
  weather: ["rain", "sun", "toast", "fog", "wind", "snow", "cold", "hot", "storm", "evening"],
  football: ["match", "matchday", "playing", "win", "bigwin", "draw", "loss", "bigloss", "rest"],
  company: ["up", "down", "level", "shut", "bigup", "bigdown", "tears", "rebound", "swing"],
  coin: ["up", "down", "level", "bigup", "bigdown", "tears", "rebound", "swing"],
  investments: ["up", "down", "level", "shut", "bigup", "bigdown", "tears", "rebound", "swing"],
  steam: ["game"],
  chess: ["chess", "checkmate"],
  countdown: ["balloon", "packed", "cake"],
  battery: ["charged", "halfway", "flat", "plugged"],
  daylight: ["morning", "sun", "evening"],
};
export const posesOf = (id: string, sport?: string) => (POSES_OF[id] ?? POSES_OF.daylight).map((p) => (id === "football" ? withBall(p, sport) : p) as Pose);
