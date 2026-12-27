/** Talks to the phone. In a plain browser (for working on the look) a stand-in answers with made-up readings. */
export type Mood = "thrilled" | "happy" | "calm" | "sleepy" | "sad" | "poorly";
export type Reading = {
  mood: Mood; /** What to do about it: a name from props.ts, or nothing. */ pose: string; subject: string; headline: string; detail: string; say: string; sky: string; series: number[]; at: number; problem: string;
};
export type Holding = { value: string; label: string; shares: number };
export type Config = { value?: string; label?: string; holdings?: Holding[] };
export type Link = { source: string; config: Config };
export type Suggestion = { value: string; label: string; detail: string };
export type Status = {
  fini: number; panel: string; top: number; bottom: number; keyboard: number; widgets: number; canPin: boolean; hearts: number; chat: boolean;
};
export type Cared = { earned: number; hearts: number; full: number; all: number };

type Native = {
  load(): string;
  save(json: string): void;
  status(): string;
  care(fini: number, kind: string, amount: number): string;
  haptic(kind: string): void;
  frames(fini: number, mood: string): number;
  pin(): void;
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
let next = 1;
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
  const care: Record<string, { hearts: number; full: number }> = {};
  const p = new URLSearchParams(location.search);
  return {
    load: () => localStorage.getItem("fini") ?? "{}",
    save: (j) => localStorage.setItem("fini", j),
    status: () => JSON.stringify({ fini: 0, panel: p.get("panel") ?? "", top: 24, bottom: 16, keyboard: 0, widgets: 0, canPin: true, chat: false, hearts: Object.values(care).reduce((n, c) => n + c.hearts, 0) }),
    care: (fini, kind, amount) => {
      const c = (care[fini] ??= { hearts: 0, full: 2 });
      let earned = 0;
      if (kind === "feed") earned = c.full >= 5 ? -1 : (c.full++, 2);
      else if (kind === "play") earned = Math.min(10, amount);
      else if (kind) earned = 1;
      c.hearts += Math.max(0, earned);
      return JSON.stringify({ earned, ...c, all: Object.values(care).reduce((n, x) => n + x.hearts, 0) });
    },
    haptic: () => {},
    frames: () => 99,
    pin: () => {},
    call: (id, method, json) => {
      const a = JSON.parse(json);
      const readings: Record<string, Partial<Reading>> = {
        weather: { mood: "happy", subject: "Leeds", headline: "Raining, 9°C", detail: "Tomorrow: clear, 11°C", say: "It's raining! I found a leaf AND a puddle!", sky: "rain" },
        football: { mood: "happy", subject: "Example FC", headline: "Beat Sample Town 2-1", detail: "Next: Test United, Wed 30 Dec", say: "We WON! I'm doing a lap of the garden!" },
        company: { mood: "happy", subject: "Example", headline: "Up 1.4% today", detail: "£3.80 a share", say: "It's growing! I've been watering it.", series: [3, 3.2, 3.1, 3.5, 3.4, 3.7, 3.8] },
        investments: { mood: "thrilled", subject: "Your investments", headline: "Up 2.6% today", detail: "Biggest move: Example, up 4.0%", say: "Look at it GO! I made a little hat.", series: [90, 92, 91, 97, 99, 98, 104] },
        steam: { mood: "happy", subject: "Player", headline: "11 hours in two weeks", detail: "Sample Quest: 31 of 49 achievements", say: "One more go. Then bed. Then one more go." },
        chess: { mood: "happy", subject: "Player", headline: "Won 6, lost 4", detail: "Rapid rating 903", say: "Checkmate! I love that word.", series: [870, 880, 875, 890, 903] },
        battery: { mood: "sleepy", subject: "Your phone", headline: "24% battery", detail: "Running on its own", say: "Getting sleepy. Got a cable?" },
        countdown: { mood: "happy", subject: a.config?.label || "The big day", headline: "12 sleeps to go", detail: "Friday 8 January", say: "I'm counting on my toes. I ran out." },
        daylight: { mood: "happy", subject: "Day and night", headline: "Good morning", say: "You're up! I'm up! Let's do something!" },
      };
      const out = method === "read"
        ? { mood: "calm", pose: "", subject: "", headline: "", detail: "", say: "", sky: p.get("weather") ?? "", series: [], at: Date.now(), problem: "", ...readings[a.source], ...(p.get("mood") ? { mood: p.get("mood") } : {}) }
        : method === "search" ? [{ value: "1", label: `${a.q} (example)`, detail: "Made up, for the browser" }] : true;
      setTimeout(() => window.__finiReply!(id, out), 500);
    },
  };
};

const native: Native = window.FiniNative ?? pretend();
export const inApp = !!window.FiniNative;

export const load = () => JSON.parse(native.load() || "{}");
export const save = (state: unknown) => native.save(JSON.stringify(state));
export const status = (): Status => JSON.parse(native.status());
/** One kind thing done for a Fini. `earned` is -1 when it is too full to eat. An empty kind only looks. */
export const care = (fini: number, kind: "" | "feed" | "play" | "stroke", amount = 0): Cared => JSON.parse(native.care(fini, kind, amount));
export const haptic = (kind: "tick" | "click" | "heavy" | "double") => native.haptic(kind);
export const framesTaken = (fini: number, mood: string) => native.frames(fini, mood);
export const pinWidget = () => native.pin();

export function call<T>(method: "read" | "search" | "frame" | "chat", args: object): Promise<T> {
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
