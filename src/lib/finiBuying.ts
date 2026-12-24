/** Buying: adults only, off until switched on, and a yes for every purchase.
 *  The rules live in the database (supabase/migrations/0039_fini_buying.sql); this only asks it. */
import { supabase } from "./supabase";

export type Purchase = { id: string; item: string; seller: string; total_pence: number; asked_at: string };
export type Standing = { adult: boolean; buying: boolean };

const must = <T,>({ data, error }: { data: T; error: unknown }): T => { if (error) throw error; return data; };

/** Null until they've answered the age question. */
export const standing = async (): Promise<Standing | null> =>
  must(await supabase.from("fini_adults").select("adult, buying").maybeSingle());

export const checkAge = async (born: string): Promise<boolean> => must(await supabase.rpc("fini_check_age", { born }));
export const setBuying = async (allow: boolean): Promise<boolean> => must(await supabase.rpc("fini_set_buying", { allow }));

export const waiting = async (): Promise<Purchase[]> =>
  must(await supabase.from("fini_purchases").select("id, item, seller, total_pence, asked_at").eq("status", "asked")
    .gt("asked_at", new Date(Date.now() - 10 * 60_000).toISOString()).order("asked_at")) ?? [];

/** Sends the total they were shown, so a price that moved can't be approved by accident. */
export const decide = async (p: Purchase, yes: boolean): Promise<"approved" | "declined" | "expired"> =>
  must(await supabase.rpc("fini_decide", { purchase: p.id, seen_pence: p.total_pence, yes }));

export const pounds = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
