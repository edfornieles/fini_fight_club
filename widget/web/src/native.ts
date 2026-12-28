/** Talks to the phone. In a plain browser (for working on the look) a stand-in answers with made-up readings. */
import type { Game } from "../../../src/components/three/football/days";
import type { Sport } from "../../../src/components/three/football/sports";
import { FOLLOWED } from "./teams";
import type { Spell } from "./life";
import { desk, news } from "./pretend";
import { livePlaces, liveReading, spotOf } from "./pretendWeather";

export type Mood = "thrilled" | "happy" | "calm" | "sleepy" | "sad" | "poorly";
export type Reading = {
  /** A team: the game this is about. */ game?: Game;
  mood: Mood; /** What to do about it: a name from props.ts, or nothing. */ pose: string; subject: string; headline: string; detail: string; say: string; sky: string; /** Seconds the clocks there are ahead of Greenwich. */ ahead?: number; /** How long the weather has lasted. */ spell?: Spell; /** Something dangerous: the headline is a warning. */ warn?: boolean; series: number[]; at: number; problem: string;
};
export type Holding = { value: string; label: string; shares: number };
export type Config = { value?: string; label?: string; /** A team's two colours, "#aabbcc,#ddeeff". */ colours?: string; /** And what it plays. */ sport?: Sport; holdings?: Holding[]; /** Weather: everywhere it can go. See places.ts. */ towns?: { value: string; label: string }[] };
export type Link = { source: string; config: Config };
export type Suggestion = { value: string; label: string; detail: string; colours?: string; sport?: Sport };
export type Status = {
  fini: number; panel: string; /** The town the widget is looking at, and whose widget it is: `fini` is only there when the widget opened the app. */ town: string; about?: number; top: number; bottom: number; keyboard: number; widgets: number; canPin: boolean; chat: boolean; /** There is a WhatsApp here to give our stickers to. */ stickers?: boolean; /** Where the browser came back to after signing in. */ back: string;
  /** A released app, whose totals count (totals.ts). */ counts?: boolean; platform?: "android" | "iphone" | "mac";
};
/** Something done on the home screen while the app was shut. */
export type Done = { do: "feed" | "cuddle"; fini: number; treat: string; at: number };

type Native = {
  load(): string;
  save(json: string): void;
  status(): string;
  done(): string;
  haptic(kind: string): void;
  frames(fini: number, mood: string): number;
  pin(): void;
  stickers(): void;
  call(id: number, method: string, json: string): void;
};
declare global {
  interface Window {
    FiniNative?: Native;
    __finiReply?: (id: number, value: unknown) => void;
    __finiEvent?: (name: string) => void;
    __finiBack?: () => boolean;
  }
}

const waiting = new Map<number, (v: unknown) => void>();
// A page that has just been reloaded can still hear answers meant for the one before it: they mustn't share numbers.
let next = 1 + Math.floor(Math.random() * 1e6) * 1000;
window.__finiReply = (id, value) => {
  waiting.get(id)?.(value);
  waiting.delete(id);
};
const heard = new Set<(name: string) => void>();
window.__finiEvent = (name) => heard.forEach((f) => f(name));
export const onNative = (f: (name: string) => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};

/** Only the phone counts. This copy exists so the page can be worked on in a browser. */
const pretend = (): Native => {
  const p = new URLSearchParams(location.search);
  return {
    load: () => localStorage.getItem("fini") ?? "{}",
    save: (j) => localStorage.setItem("fini", j),
    status: () => JSON.stringify({ fini: desk.fini, panel: desk.panel || (p.get("panel") ?? ""), town: desk.town, about: desk.shown || (JSON.parse(localStorage.getItem("fini") ?? "{}").favourite ?? 0), top: desk.on ? 34 : 24, bottom: desk.on ? 24 : 16, keyboard: 0, widgets: desk.widgets, canPin: true, chat: false, back: "" }),
    done: () => "[]",
    haptic: () => {},
    frames: (fini, mood) => (desk.on ? desk.count(fini, mood) : 99),
    pin: () => desk.pinned(),
    stickers: () => {},
    call: (id, method, json) => {
      const a = JSON.parse(json);
      if (method === "frame") desk.keep(a.fini, a.mood, a.i, a.data);
      const answer = (out: unknown) => window.__finiReply!(id, out), sorry = (e: unknown) => answer({ error: String(e) });
      const web = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
      // The simulated phone looks at the real sky, unless a weather was chosen beside it.
      if (method === "look") return void web(a.url).then(answer, sorry);
      if (desk.on && method === "search" && a.source === "weather") return void livePlaces(a.q, web).then(answer, sorry);
      if (desk.on && method === "read" && a.source === "weather" && !desk.sky && spotOf(a.config)) return void liveReading(a.config, web).then(answer, sorry);
      const out = method === "read"
        ? { mood: "calm", pose: "", subject: "", headline: "", detail: "", say: "", sky: p.get("weather") ?? "", series: [], at: Date.now(), problem: "", ...news(a.source, a.config), ...(p.get("mood") ? { mood: p.get("mood") } : {}) }
        : method === "search" ? a.source === "football" ? FOLLOWED.map((sport, i) => ({ value: String(i + 1), label: a.q, detail: "Made up", sport })) : [{ value: "1", label: `${a.q} (example)`, detail: "Made up, for the browser" }] : true;
      setTimeout(() => window.__finiReply!(id, out), method === "frame" ? 0 : 500);
    },
  };
};

const native: Native = window.FiniNative ?? pretend();
export const inApp = !!window.FiniNative;

export const load = () => JSON.parse(native.load() || "{}");
export const save = (state: unknown) => native.save(JSON.stringify(state));
export const status = (): Status => JSON.parse(native.status());
/** Everything since the last time this was asked. */
export const doneOutside = (): Done[] => JSON.parse(native.done());
export const haptic = (kind: "tick" | "click" | "heavy" | "double") => native.haptic(kind);
export const framesTaken = (fini: number, mood: string) => native.frames(fini, mood);
export const pinWidget = () => native.pin();
export const addStickers = () => native.stickers();

export function call<T>(method: "read" | "search" | "frame" | "chat" | "look" | "apple", args: object): Promise<T> {
  const id = next++;
  return new Promise((yes, no) => {
    waiting.set(id, (v) => {
      const bad = v && typeof v === "object" && "error" in v;
      if (bad) no(new Error(String((v as { error: unknown }).error)));
      else yes(v as T);
    });
    native.call(id, method, JSON.stringify(args));
  });
}
