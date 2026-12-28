/** The new specials that have come out so far, and which of them can still be had. The database keeps the dates
 *  (fini_visitors), so nothing here goes by the clock of the device. Until it answers there are none. */
import { useEffect } from "react";
import { create } from "zustand";
import { newSpecials } from "../game/run/newSpecials";
import { roster, type Fini } from "../game/run/roster";
import { isOnline, supabase } from "../lib/supabase";

/** `closes` is the first moment it is too late. `here` is whether packs have it now. */
export type Visitor = { token: number; opens: string; closes: string; here: boolean };

const ours = new Set(newSpecials.map((f) => f.tokenId));
export function readVisitors(data: unknown): Visitor[] {
  if (!Array.isArray(data)) return [];
  return data.filter((v): v is Visitor => !!v && ours.has(v.token) && typeof v.here === "boolean" && !Number.isNaN(Date.parse(v.opens)) && !Number.isNaN(Date.parse(v.closes)));
}

const store = create<{ out: Visitor[] }>(() => ({ out: [] }));
/** When to look again: just after their month ends, and every hour in case the next one has come. */
export function lookAgainIn(out: readonly Visitor[], now = Date.now()) {
  const here = out.find((v) => v.here), left = here ? Date.parse(here.closes) - now : Infinity;
  return Math.min(3_600_000, left > 0 ? left + 1000 : 60_000); // a device whose clock is ahead looks once a minute
}
/** What to go by when the database doesn't answer: whoever was here still is, until their month is over. */
export const stillHere = (out: readonly Visitor[], now = Date.now()) => out.map((v) => (v.here && Date.parse(v.closes) <= now ? { ...v, here: false } : v));

let asked = 0, timer: ReturnType<typeof setTimeout> | undefined;
async function look(due = false) {
  if (!isOnline || (!due && Date.now() - asked < 60_000)) return;
  asked = Date.now();
  const { data, error } = await supabase.rpc("fini_visitors").abortSignal(AbortSignal.timeout(8000));
  if (error) asked = 0;
  store.setState(({ out }) => ({ out: error ? stillHere(out) : readVisitors(data) }));
  clearTimeout(timer);
  timer = setTimeout(() => { if (!document.hidden) void look(true); }, lookAgainIn(store.getState().out));
}

/** Newest first. Looks again when someone comes back to the page, and as a month ends. */
export function useVisitors(): Visitor[] {
  useEffect(() => {
    const again = () => { if (!document.hidden) void look(); };
    again();
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);
  return store((s) => s.out);
}

/** Everyone there is to find: a new special only once it has come out, or when it is already theirs. */
export const everyone = (out: readonly Visitor[], has: (id: number) => boolean): Fini[] =>
  roster.filter((f) => !f.only || has(f.tokenId) || out.some((v) => v.token === f.tokenId));
