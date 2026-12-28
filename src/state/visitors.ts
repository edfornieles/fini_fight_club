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
let asked = 0;
async function look() {
  if (!isOnline || Date.now() - asked < 60_000) return;
  asked = Date.now();
  const { data, error } = await supabase.rpc("fini_visitors").abortSignal(AbortSignal.timeout(8000));
  if (error) asked = 0;
  else store.setState({ out: readVisitors(data) });
}

/** Newest first. Looks again when someone comes back to the page. */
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
