/** Daily reasons to come back: a 7-day gift streak from your best bud, and three small jobs a day.
 *  Saved per account on this device. */
import { create } from "zustand";
import { useAccount } from "./accountStore";
import { useEnergy } from "./energyStore";
import type { SnackKind } from "../game/energy";
import type { GearId } from "../game/gear";

export type JobId = "win1" | "win2" | "feed" | "bud" | "camp";
export const JOBS: Record<JobId, { icon: string; text: string; need: number }> = {
  win1: { icon: "🏆", text: "Win a cup battle", need: 1 },
  win2: { icon: "🏆", text: "Win 2 cup battles", need: 2 },
  feed: { icon: "🍓", text: "Feed a Finiboo a snack", need: 1 },
  bud: { icon: "💛", text: "Visit your favourite", need: 1 },
  camp: { icon: "🎒", text: "Hand out 2 snacks in a cup", need: 2 },
};
export const JOB_STARS = 20;
export const ALL_JOBS_BONUS = 30;

export type StreakGift = { stars: number; snacks: SnackKind[]; gear: GearId[]; label: string };
/** Day 1..7 of the streak; day 7 is the big one, then it starts again. */
export const STREAK_GIFTS: StreakGift[] = [
  { stars: 15, snacks: ["strawberry"], gear: [], label: "15 ⭐ + a strawberry" },
  { stars: 20, snacks: ["cookie"], gear: [], label: "20 ⭐ + a cookie" },
  { stars: 25, snacks: ["strawberry", "cookie"], gear: [], label: "25 ⭐ + 2 treats" },
  { stars: 30, snacks: ["honeycake"], gear: [], label: "30 ⭐ + a honey cake" },
  { stars: 35, snacks: ["cookie"], gear: ["berrypack"], label: "35 ⭐ + a Berry Backpack" },
  { stars: 40, snacks: ["jelly"], gear: [], label: "40 ⭐ + a jelly" },
  { stars: 100, snacks: ["picnic", "jelly"], gear: ["starboots"], label: "100 ⭐ + a picnic, a jelly and Star Boots!" },
];

type Saved = { day: string; streak: number; lastClaim: string; jobs: JobId[]; progress: Partial<Record<JobId, number>>; paid: JobId[]; bonus: boolean };
type State = Saved & {
  owner: string;
  /** Claim today's streak gift; returns it, or null if already claimed today. */
  claim: () => (StreakGift & { day: number }) | null;
  bump: (job: JobId, n?: number) => void;
};

const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.daily`;

/** Three of the jobs, picked by the date, so everyone shares the day's list. */
export function jobsFor(day: string): JobId[] {
  const pool = Object.keys(JOBS) as JobId[];
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const out: JobId[] = [];
  while (out.length < 3) {
    const j = pool[h % pool.length];
    h = (Math.imul(h, 2654435761) + 7) >>> 0;
    if (!out.includes(j) && !(j === "win2" && out.includes("win1")) && !(j === "win1" && out.includes("win2"))) out.push(j);
  }
  return out;
}

function load(o: string): Saved {
  const fresh = { day: today(), jobs: jobsFor(today()), progress: {}, paid: [], bonus: false };
  try {
    const s = JSON.parse(localStorage.getItem(key(o)) ?? "null") as Saved | null;
    if (!s) return { streak: 0, lastClaim: "", ...fresh };
    return s.day === today() ? s : { ...s, ...fresh };
  } catch {
    return { streak: 0, lastClaim: "", ...fresh };
  }
}

export const useDaily = create<State>((set, get) => {
  const write = (patch: Partial<Saved>) => {
    const next = { ...get(), ...patch };
    set(patch);
    try {
      const { day, streak, lastClaim, jobs, progress, paid, bonus } = next;
      localStorage.setItem(key(get().owner), JSON.stringify({ day, streak, lastClaim, jobs, progress, paid, bonus }));
    } catch { /* storage full or blocked */ }
  };
  const fresh = () => { if (get().day !== today()) set({ ...load(get().owner) }); };
  return {
    owner: owner(),
    ...load(owner()),
    claim: () => {
      fresh();
      const { lastClaim, streak } = get();
      if (lastClaim === today()) return null;
      const day = lastClaim === yesterday() ? (streak % 7) + 1 : 1;
      const gift = STREAK_GIFTS[day - 1];
      useAccount.getState().addStars(gift.stars);
      useEnergy.getState().addSnacks(gift.snacks);
      if (gift.gear.length) useEnergy.getState().addGear(gift.gear);
      write({ streak: day, lastClaim: today() });
      return { ...gift, day };
    },
    bump: (job, n = 1) => {
      fresh();
      const { jobs, progress, paid, bonus } = get();
      if (!jobs.includes(job) || paid.includes(job)) return;
      const have = Math.min(JOBS[job].need, (progress[job] ?? 0) + n);
      const done = have >= JOBS[job].need;
      const nextPaid = done ? [...paid, job] : paid;
      const allDone = nextPaid.length === jobs.length && !bonus;
      if (done) useAccount.getState().addStars(JOB_STARS + (allDone ? ALL_JOBS_BONUS : 0));
      if (allDone) useEnergy.getState().addSnacks(["honeycake"]);
      write({ progress: { ...progress, [job]: have }, paid: nextPaid, bonus: bonus || allDone });
    },
  };
});

useAccount.subscribe(() => {
  const o = owner();
  if (o !== useDaily.getState().owner) useDaily.setState({ owner: o, ...load(o) });
});
