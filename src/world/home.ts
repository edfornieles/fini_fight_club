/** Looking after Finiboos: treats, energy, closeness, the daily gift and the daily jobs. One set of rules for
 *  fini.boo and every app. Everything a player does is a small `Deed`, and `apply` works out what it changes.
 *  A device keeps the deeds it hasn't saved yet and replays them on top of the account's copy, so two devices
 *  never wipe each other's news and nothing is claimed twice. No storage and no network here: see homeSync.ts. */
import { FAVES } from "../game/dojo/items";
import type { SnackId } from "../game/dojo/types";
import { ENTRY_COST, LOSS_COST, MAX_ENERGY, PANTRY_SNACKS, START_PANTRY, energyNow, withEnergy, type EnergyMark, type SnackKind } from "../game/energy";
import { GEAR, GEAR_RACES, type GearId } from "../game/gear";
import { roster } from "../game/run/roster";

type Count<K extends string> = Partial<Record<K, number>>;
type PerFini<T> = Record<string, T>;
export type Owed = { id: string; amount: number };
export type Home = {
  /** False until a device has put its things here for the first time. */
  begun: boolean;
  treats: Count<SnackKind>;
  gear: Count<GearId>;
  wearing: PerFini<GearId>;
  /** Races already run in the piece of each kind that is in use. */
  worn: Count<GearId>;
  energy: PerFini<EnergyMark>;
  /** Closeness from care at home, and battles fought together. The two added up are how close you are. */
  close: PerFini<number>;
  fought: PerFini<number>;
  visited: PerFini<string>;
  /** Today's treats, cuddles and games. */
  today: { day: string; fed: PerFini<number>; cuddled: PerFini<number>; /** Games of ball that paid. */ balls: number; jobs: Count<JobId>; paid: JobId[]; bonus: boolean };
  gift: { day: string; streak: number };
  /** The last day the favourite found a treat at home, and the last adventure that brought treats back. */
  found: string;
  trip: string;
  seen: number | null;
  /** Stars earned here that haven't reached the player's balance yet. */
  owed: Owed[];
  /** Deeds already counted, newest last, so one sent twice counts once. */
  counted: string[];
};

const EMPTY_DAY = { fed: {}, cuddled: {}, balls: 0, jobs: {}, paid: [], bonus: false };
export const emptyHome = (): Home => ({
  begun: false, treats: {}, gear: {}, wearing: {}, worn: {}, energy: {}, close: {}, fought: {}, visited: {},
  today: { day: "", ...EMPTY_DAY }, gift: { day: "", streak: 0 }, found: "", trip: "", seen: null, owed: [], counted: [],
});
/** Someone who has never played. */
export const newHome = (): Home => ({ ...emptyHome(), begun: true, treats: { ...START_PANTRY } });

export type Act =
  | { do: "feed"; fini: number; treat: SnackKind }
  | { do: "picnic"; finis: number[] }
  | { do: "cuddle" | "visit"; fini: number }
  /** A finished game of ball, and how many times it was hit. */
  | { do: "play"; fini: number; hits?: number }
  /** The favourite is back from its adventure. `day` is the day it went. */
  | { do: "welcome"; fini: number; day: string }
  | { do: "find" | "gift" | "seen" }
  | { do: "job"; job: JobId; n?: number }
  | { do: "cup" | "lose"; finis: number[] }
  | { do: "fought"; bonds: PerFini<number> }
  | { do: "treats"; list: SnackKind[] }
  /** Bought treats go into the bag for a cup, and are used up. */
  | { do: "pack"; list: SnackKind[] }
  | { do: "gear"; list: GearId[] }
  | { do: "wear"; fini: number; gear: GearId | null }
  | { do: "use"; finis: number[] }
  /** Sets off in a race wearing something. */
  | { do: "race"; fini: number }
  /** These stars have reached the balance. */
  | { do: "paid"; ids: string[] }
  /** A device adds what it kept before the account had a home. `fresh` has nothing but the starting treats. */
  | { do: "bring"; home: Home; fresh: boolean };
export type Deed = Act & { id: string; at: number };
export const deed = (act: Act, at = Date.now()): Deed => ({ ...act, id: crypto.randomUUID(), at });

export type Outcome = {
  home: Home;
  /** False when nothing happened: no treat left, too full, already claimed, too tired. */
  ok: boolean;
  stars: number;
  treats: SnackKind[];
  gear: GearId[];
  /** Energy and closeness gained. */
  energy: number;
  closer: number;
};

/** The day flips at midnight UTC everywhere, so a gift can't be claimed twice by travelling. */
export const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const daysAfter = (day: string, n: number) => dayOf(Date.parse(day) + n * 864e5);

export const FEEDS_A_DAY = 3;
const family = new Map(roster.map((f) => [f.tokenId, f.family]));
/** The food this Finiboo loves, in battles and at home. */
export const favouriteFood = (fini: number): SnackId => FAVES[family.get(fini) ?? "DOGE"].item;
export const closeness = (h: Home, fini: number) => (h.close[fini] ?? 0) + (h.fought[fini] ?? 0);
/** How many more treats today bring this one closer. An app can show it as being peckish. */
export const feedsLeft = (h: Home, fini: number, at = Date.now()) => FEEDS_A_DAY - (h.today.day === dayOf(at) ? h.today.fed[fini] ?? 0 : 0);

export type JobId = "win1" | "win2" | "camp" | "feed" | "bud" | "play";
const BATTLES: JobId[] = ["win1", "win2", "camp"];
export const JOBS: Record<JobId, { icon: string; text: string; need: number }> = {
  // Every day has one of these three. In the app, welcoming your favourite home does it instead.
  win1: { icon: "🏆", text: "Win a battle or a race, or welcome your favourite home from an adventure", need: 1 },
  win2: { icon: "🏆", text: "Win 2 battles or races, or welcome your favourite home from an adventure", need: 2 },
  camp: { icon: "🎒", text: "Hand out 2 snacks in a cup, or welcome your favourite home from an adventure", need: 2 },
  feed: { icon: "🍓", text: "Feed a Finiboo a treat", need: 1 },
  bud: { icon: "💛", text: "Visit your favourite", need: 1 },
  play: { icon: "⚽", text: "Play ball with a Finiboo", need: 1 },
};
export const JOB_STARS = 20;
export const ALL_JOBS_BONUS = 30;
/** A game of ball pays a little, whoever you play with, for the first few of the day. Dropping it at once pays nothing. */
export const BALL_STARS = 5;
export const BALLS_A_DAY = 5;
export const BALL_HITS = 3;
/** The day's three, the same for everyone. All can be done on the website or in the app. */
export function jobsFor(day: string): JobId[] {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const home: JobId[] = ["feed", "bud", "play"];
  const skipped = home[h % 3];
  return [BATTLES[(h >>> 4) % 3], ...home.filter((j) => j !== skipped)];
}

export type StreakGift = { stars: number; snacks: SnackKind[]; gear: GearId[]; label: string };
/** Day 1..7 of the streak; day 7 is the big one, then it starts again. */
export const STREAK_GIFTS: StreakGift[] = [
  { stars: 15, snacks: ["berry"], gear: [], label: "15 ⭐ + a berry" },
  { stars: 20, snacks: ["acorn"], gear: [], label: "20 ⭐ + an acorn" },
  { stars: 25, snacks: ["berry", "acorn"], gear: [], label: "25 ⭐ + 2 treats" },
  { stars: 30, snacks: ["honey"], gear: [], label: "30 ⭐ + honey" },
  { stars: 35, snacks: ["acorn"], gear: ["berrypack"], label: "35 ⭐ + a Berry Backpack" },
  { stars: 40, snacks: ["fizzy_pop"], gear: [], label: "40 ⭐ + a fizzy pop" },
  { stars: 100, snacks: ["picnic", "fizzy_pop"], gear: ["starboots"], label: "100 ⭐ + a picnic, a fizzy pop and Star Boots!" },
];
/** Which day of the streak is next, and whether today's gift is still there. */
export function giftNow(h: Home, at = Date.now()): { ready: boolean; day: number } {
  const today = dayOf(at);
  if (h.gift.day >= today) return { ready: false, day: h.gift.streak };
  return { ready: true, day: h.gift.day === daysAfter(today, -1) ? (h.gift.streak % 7) + 1 : 1 };
}

const add = <T extends Record<string, any>>(to: T, key: string | number, n: number): T => ({ ...to, [key]: ((to as any)[key] ?? 0) + n });
const plus = <T extends Count<any>>(a: T, b: T): T => Object.entries(b).reduce((o, [k, n]) => add(o, k, n as number), a);
const latest = <T extends string>(a: PerFini<T>, b: PerFini<T>) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || v > out[k]) out[k] = v;
  return out;
};
const without = <K extends string>(a: Count<K>, keys: (K | undefined)[]) => Object.fromEntries(Object.entries(a).filter(([k]) => !keys.includes(k as K))) as Count<K>;
const COUNTED = 80;

/** What one deed does. Pure: the same deed on the same home always gives the same answer. */
export function apply(before: Home, d: Deed): Outcome {
  const out: Outcome = { home: before, ok: false, stars: 0, treats: [], gear: [], energy: 0, closer: 0 };
  if (before.counted.includes(d.id)) return out;
  const day = dayOf(d.at);
  let h: Home = before.today.day < day ? { ...before, today: { day, ...EMPTY_DAY } } : before;
  // A deed can arrive days late from a phone that was offline. It still feeds, but it can't touch a newer day's jobs.
  const late = h.today.day !== day;

  const give = (list: SnackKind[]) => { for (const t of list) h = { ...h, treats: add(h.treats, t, 1) }; out.treats.push(...list); };
  const closer = (fini: number, n: number) => { h = { ...h, close: add(h.close, fini, n) }; out.closer += n; };
  const job = (id: JobId, n = 1) => {
    const jobs = jobsFor(day), t = h.today;
    if (late || !jobs.includes(id) || t.paid.includes(id)) return;
    const have = Math.min(JOBS[id].need, (t.jobs[id] ?? 0) + n), done = have >= JOBS[id].need;
    const paid = done ? [...t.paid, id] : t.paid, all = !t.bonus && jobs.every((j) => paid.includes(j));
    h = { ...h, today: { ...t, jobs: { ...t.jobs, [id]: have }, paid, bonus: t.bonus || all } };
    if (done) out.stars += JOB_STARS;
    if (all) { out.stars += ALL_JOBS_BONUS; give(["honey"]); }
  };
  const eat = (fini: number, treat: SnackKind) => {
    const was = energyNow(h.energy[fini], d.at), fed = late ? FEEDS_A_DAY : h.today.fed[fini] ?? 0;
    const mark = withEnergy(h.energy[fini], d.at, PANTRY_SNACKS[treat].energy);
    h = { ...h, energy: { ...h.energy, [fini]: mark } };
    out.energy += energyNow(mark, d.at) - was;
    if (fed < FEEDS_A_DAY) {
      h = { ...h, today: { ...h.today, fed: { ...h.today.fed, [fini]: fed + 1 } } };
      closer(fini, treat === favouriteFood(fini) ? 2 : 1);
    }
  };
  /** After three treats in a day, a full Finiboo leaves the next one for later. */
  const hungry = (fini: number) => energyNow(h.energy[fini], d.at) < MAX_ENERGY || (!late && (h.today.fed[fini] ?? 0) < FEEDS_A_DAY);
  /** Cuddles and games count until three kind things that day. They never use up the treats' three. */
  const cuddle = (fini: number) => {
    const n = h.today.cuddled[fini] ?? 0;
    if (late || n + (h.today.fed[fini] ?? 0) >= FEEDS_A_DAY) return;
    h = { ...h, today: { ...h.today, cuddled: { ...h.today.cuddled, [fini]: n + 1 } } };
    closer(fini, 1);
  };
  const tire = (finis: number[], cost: number) => {
    const energy = { ...h.energy };
    for (const f of finis) energy[f] = withEnergy(energy[f], d.at, -cost);
    h = { ...h, energy };
  };

  switch (d.do) {
    case "feed":
      if (!h.treats[d.treat] || PANTRY_SNACKS[d.treat].team || !hungry(d.fini)) return out;
      h = { ...h, treats: add(h.treats, d.treat, -1) };
      eat(d.fini, d.treat);
      job("feed");
      break;
    case "picnic":
      if (!h.treats.picnic || !d.finis.some(hungry)) return out;
      h = { ...h, treats: add(h.treats, "picnic", -1) };
      for (const f of d.finis) eat(f, "picnic");
      job("feed");
      break;
    case "cuddle": cuddle(d.fini); break;
    case "play":
      cuddle(d.fini);
      if (!late && (d.hits ?? 0) >= BALL_HITS && h.today.balls < BALLS_A_DAY) {
        h = { ...h, today: { ...h.today, balls: h.today.balls + 1 } };
        out.stars += BALL_STARS;
      }
      job("play");
      break;
    case "visit":
      if ((h.visited[d.fini] ?? "") < day) { h = { ...h, visited: { ...h.visited, [d.fini]: day } }; closer(d.fini, 1); }
      job("bud");
      break;
    case "welcome":
      // Adventures run on the phone's own clock, so its day can be one ahead of ours.
      if (d.day <= h.trip || d.day > daysAfter(day, 1)) return out;
      h = { ...h, trip: d.day };
      give([d.at % 3 ? "berry" : "acorn", favouriteFood(d.fini)]);
      for (const j of BATTLES) job(j, JOBS[j].need);
      break;
    case "find":
      if (h.found >= day) return out;
      h = { ...h, found: day };
      give([d.at % 10 < 3 ? "acorn" : "berry"]);
      break;
    case "gift": {
      const { ready, day: streak } = giftNow(h, d.at);
      if (!ready) return out;
      const g = STREAK_GIFTS[streak - 1];
      h = { ...h, gift: { day, streak } };
      give(g.snacks);
      for (const x of g.gear) h = { ...h, gear: add(h.gear, x, 1) };
      out.gear.push(...g.gear);
      out.stars += g.stars;
      break;
    }
    case "seen": h = { ...h, seen: Math.max(h.seen ?? 0, d.at) }; break;
    case "job": job(d.job, d.n); break;
    case "cup":
      if (d.finis.some((f) => energyNow(h.energy[f], d.at) < ENTRY_COST)) return out;
      tire(d.finis, ENTRY_COST);
      break;
    case "lose": tire(d.finis, LOSS_COST); break;
    case "fought": h = { ...h, fought: plus(h.fought, d.bonds) }; break;
    case "treats": give(d.list); break;
    case "pack": {
      let treats = h.treats;
      for (const t of d.list) {
        if (!treats[t]) return out;
        treats = add(treats, t, -1);
      }
      h = { ...h, treats };
      break;
    }
    case "gear": for (const x of d.list) h = { ...h, gear: add(h.gear, x, 1) }; out.gear.push(...d.list); break;
    case "wear": {
      const old = h.wearing[d.fini], { [d.fini]: _, ...rest } = h.wearing;
      if (d.gear && d.gear !== old && !h.gear[d.gear]) return out;
      const bag = old ? add(h.gear, old, 1) : h.gear;
      h = d.gear ? { ...h, gear: add(bag, d.gear, -1), wearing: { ...rest, [d.fini]: d.gear } } : { ...h, gear: bag, wearing: rest };
      break;
    }
    case "use":
      h = { ...h, worn: without(h.worn, d.finis.map((f) => h.wearing[f])) };
      h = { ...h, wearing: Object.fromEntries(Object.entries(h.wearing).filter(([f]) => !d.finis.includes(Number(f)))) };
      break;
    case "race": {
      const on = h.wearing[d.fini];
      if (!on) return out;
      const races = (h.worn[on] ?? 0) + 1;
      if (races < GEAR_RACES) h = { ...h, worn: { ...h.worn, [on]: races } };
      else {
        const { [d.fini]: _, ...rest } = h.wearing;
        h = { ...h, wearing: rest, worn: without(h.worn, [on]) };
      }
      break;
    }
    case "paid": h = { ...h, owed: h.owed.filter((o) => !d.ids.includes(o.id)) }; break;
    case "bring":
      if (d.fresh && h.begun) return out;
      h = together(h, d.home, d.at);
      break;
  }
  if (out.stars) h = { ...h, owed: [...h.owed, { id: d.id, amount: out.stars }] };
  h = { ...h, counted: [...h.counted, d.id].slice(-COUNTED) };
  return { ...out, home: h, ok: true };
}

/** Two homes kept apart until now. Nobody loses a treat, so counts add up. What can only happen once a day stays once. */
function together(a: Home, b: Home, at: number): Home {
  const energy = { ...a.energy };
  for (const [f, m] of Object.entries(b.energy)) if (!energy[f] || energyNow(m, at) > energyNow(energy[f], at)) energy[f] = m;
  const gear = plus(a.gear, b.gear), wearing = { ...b.wearing, ...a.wearing };
  // Only one piece each, so a second one goes back in the bag.
  const spare = Object.entries(b.wearing).filter(([f]) => a.wearing[f]).map(([, g]) => g);
  const [old, now] = a.today.day < b.today.day ? [a.today, b.today] : [b.today, a.today];
  const most = <K extends string>(x: Count<K>, y: Count<K>) => {
    const out = { ...x };
    for (const k of Object.keys(y) as K[]) out[k] = Math.max(out[k] ?? 0, y[k] ?? 0);
    return out;
  };
  const today = old.day !== now.day ? now : {
    day: now.day, fed: most(now.fed, old.fed) as PerFini<number>, cuddled: most(now.cuddled, old.cuddled) as PerFini<number>, balls: Math.max(now.balls, old.balls),
    jobs: most(now.jobs, old.jobs), paid: [...new Set([...now.paid, ...old.paid])], bonus: now.bonus || old.bonus,
  };
  const later = (x: string, y: string) => (x > y ? x : y);
  return {
    begun: true, treats: plus(a.treats, b.treats), gear: spare.reduce((g, x) => add(g, x, 1), gear), wearing, worn: most(a.worn, b.worn), energy,
    close: plus(a.close, b.close), fought: plus(a.fought, b.fought), visited: latest(a.visited, b.visited), today,
    gift: a.gift.day === b.gift.day ? { day: a.gift.day, streak: Math.max(a.gift.streak, b.gift.streak) } : a.gift.day > b.gift.day ? a.gift : b.gift,
    found: later(a.found, b.found), trip: later(a.trip, b.trip), seen: Math.max(a.seen ?? 0, b.seen ?? 0) || null,
    owed: [...a.owed, ...b.owed.filter((o) => !a.owed.some((x) => x.id === o.id))], counted: [...new Set([...b.counted, ...a.counted])].slice(-COUNTED),
  };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 1e6;
const pick = <T>(v: unknown, key: (k: string) => boolean, ok: (x: unknown) => x is T): Record<string, T> =>
  Object.fromEntries(Object.entries(obj(v)).filter(([k, x]) => key(k) && ok(x))) as Record<string, T>;
const isFini = (k: string) => family.has(Number(k));
const isGear = (v: unknown): v is GearId => typeof v === "string" && v in GEAR;
const isJob = (v: unknown): v is JobId => typeof v === "string" && v in JOBS;
const isMark = (v: unknown): v is EnergyMark => Number.isFinite(obj(v).e) && Number.isFinite(obj(v).at);

/** Treats had other names before they became the same food as in battles. One for one, with the same energy. */
const OLD_NAMES: Record<string, SnackKind> = { strawberry: "berry", cookie: "acorn", honeycake: "honey", jelly: "fizzy_pop" };
export function cleanTreats(v: unknown): Count<SnackKind> {
  let out: Count<SnackKind> = {};
  for (const [k, n] of Object.entries(obj(v))) {
    const kind = OLD_NAMES[k] ?? k;
    if (kind in PANTRY_SNACKS && isCount(n)) out = add(out, kind, n);
  }
  return out;
}

/** Never trust the shape of what comes back. */
export function cleanHome(raw: unknown): Home {
  const r = obj(raw), t = obj(r.today), g = obj(r.gift);
  return {
    begun: r.begun === true,
    treats: cleanTreats(r.treats),
    gear: pick(r.gear, isGear, isCount),
    wearing: pick(r.wearing, isFini, isGear),
    worn: pick(r.worn, isGear, isCount),
    energy: pick(r.energy, isFini, isMark),
    close: pick(r.close, isFini, isCount),
    fought: pick(r.fought, isFini, isCount),
    visited: pick(r.visited, isFini, isDay),
    today: {
      day: isDay(t.day) ? t.day : "", fed: pick(t.fed, isFini, isCount), cuddled: pick(t.cuddled, isFini, isCount), balls: isCount(t.balls) ? t.balls : 0,
      jobs: pick(t.jobs, isJob, isCount), paid: Array.isArray(t.paid) ? [...new Set(t.paid.filter(isJob))] : [], bonus: t.bonus === true,
    },
    gift: isDay(g.day) && isCount(g.streak) && g.streak <= 7 ? { day: g.day, streak: g.streak } : { day: "", streak: 0 },
    found: isDay(r.found) ? r.found : "",
    trip: isDay(r.trip) ? r.trip : "",
    seen: Number.isFinite(r.seen) ? (r.seen as number) : null,
    owed: (Array.isArray(r.owed) ? r.owed : []).map(obj).filter((o) => typeof o.id === "string" && isCount(o.amount) && o.amount <= 400).map((o) => ({ id: o.id as string, amount: o.amount as number })),
    counted: (Array.isArray(r.counted) ? r.counted : []).filter((x): x is string => typeof x === "string").slice(-COUNTED),
  };
}
