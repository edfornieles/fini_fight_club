/** Everything the iPhone's own code asks, in one small file that runs without a page (Core.swift). Values go in and out as JSON, so
 *  nothing here can be half understood on the other side. Anything slow answers through `reply`. */
import type { Done, Link, Reading } from "../native";
import { feed, pat } from "./care";
import { count, type KeptDay } from "./count";
import { type Look, linkOf, nextTown, plan, REACT_MS, reacting, type State, whoIs } from "./plan";
import { paint } from "./paint";
import { type Fetch, skyFrom } from "./norway";
import { look, type Net, type Phone, read, search, type Town } from "./sources";

// What Core.swift lends it. `patience` is how many milliseconds a forecast is good enough for: none in the app, a few hours in the widget.
declare const fetchText: (url: string, since: string, ok: (text: string | null, changed: string, next: number) => void, no: (why: string) => void) => void;
declare const loadFile: (name: string) => string | null, saveFile: (name: string, text: string) => void, findTowns: (q: string, count: number) => string, zoneAt: (lat: number, lng: number) => string, patience: number;
const page: Fetch = (url, since) => new Promise((ok, no) => fetchText(url, since, (text, changed, next) => ok({ text, changed, next }), (why) => no(new Error(why))));
const net = (): Net => ({ get: async (url) => (await page(url, "")).text ?? "", sky: skyFrom(page, { load: loadFile, save: saveFile }, zoneAt, patience), towns: (q, count) => JSON.parse(findTowns(q, count)) as Town[] });

type Asks = {
  read: { source: string; config: Link["config"]; phone: Phone; now: number };
  search: { source: string; q: string };
  look: { url: string; now: number };
  plan: { state: State; fini: number; town: string; reading: Reading | null; now: number; touched?: { pose: string; say: string } | null };
  link: { state: State; fini: number; town: string };
  feed: { state: State; done: Done[]; fini: number; now: number };
  pat: { done: Done[]; fini: number; now: number };
  paint: { look: Look; w: number; h: number };
  count: { kept: KeptDay | null; now: number };
};
const answers: { [K in keyof Asks]: (a: Asks[K]) => unknown } = {
  read: (a) => read(net(), a.phone, new Date(a.now), a.source, a.config ?? {}),
  search: (a) => search(net(), a.source, a.q),
  look: (a) => look(net(), a.url, new Date(a.now)),
  async plan(a) {
    const fini = whoIs(a.state, a.fini), out = await plan(a.state, fini, a.town, a.reading, new Date(a.now)), t = a.touched, first = out.entries[0];
    // From now, not from the touch: a busy phone can take seconds to draw it.
    if (t && first) out.entries.splice(0, 1, { at: a.now, look: reacting(first.look, t.pose, t.say) }, { at: a.now + REACT_MS, look: first.look });
    return out;
  },
  /** Who this widget shows, what they are linked to, and the town after this one. */
  link: (a) => { const fini = whoIs(a.state, a.fini), link = linkOf(a.state, fini, a.town); return { fini, link, next: nextTown(link) }; },
  /** The list to keep, and what it does and says about it. */
  feed(a) {
    const { ate, done } = feed(a.state.larder ?? {}, a.done, a.fini, a.now);
    return { done, pose: ate ? "eat" : "happy", say: ate ? "Nom nom nom!" : ate === null ? "I'm full! Save it for later." : "The cupboard's empty! Come and see me." };
  },
  pat: (a) => ({ done: pat(a.done, a.fini, a.now), pose: "love", say: "Ooh. Left a bit." }),
  paint: (a) => paint(a.look, a.w, a.h),
  count: (a) => count(a.kept, a.now),
};
/** Answers at once whenever it can. */
export function ask(what: keyof Asks, json: string, reply: (json: string) => void) {
  const yes = (v: unknown) => reply(JSON.stringify(v ?? null)), no = (e: unknown) => reply(JSON.stringify({ error: String((e as Error)?.message ?? e) }));
  try {
    const out = (answers[what] as (a: unknown) => unknown)(JSON.parse(json));
    if (out instanceof Promise) out.then(yes, no); else yes(out);
  } catch (e) { no(e); }
}
