/** Where a shared Finiboo is kept. On the server (migration 0056) only the friends looking after it can read it, and what
 *  is sent is a word from a short list, never anything typed. `pretend` keeps one on this device with both friends on it,
 *  for trying it out. */
import { supabase } from "../lib/supabase";
import { type Calm, type Deed, type Pal, recent, type What } from "./pal";

export type Shared = Pal & { me: number };
export type Waiting = { id: string; code: string };

const KEY = "fini.together.try", FLOSS = 1207;
type Pretend = { pal: Pal; seen: number[] };
export const pretend = {
  start: (): Pretend => ({ pal: { id: "try", fini: FLOSS, friends: [{ seat: 0, nick: 0, knack: "hum" }, { seat: 1, nick: 1, knack: "cocoa" }], deeds: [] }, seen: [0, 0] }),
  load(): Pretend {
    try { const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pretend | null; if (p?.pal?.friends?.length === 2 && Array.isArray(p.pal.deeds)) return { ...p, pal: { ...p.pal, deeds: recent(p.pal.deeds) } }; } catch { /* blocked, or nonsense */ }
    return pretend.start();
  },
  save(p: Pretend) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* blocked */ } },
};
export type { Pretend };

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
type Row = { id: string; fini: number | null; me: number; friends: Pal["friends"]; deeds: { id: number; seat: number; what: What; extra: string | null; at: string }[] };
const read = (r: Row): Shared => ({ id: r.id, fini: r.fini ?? 0, me: r.me, friends: r.friends, deeds: r.deeds.map((d): Deed => ({ id: String(d.id), seat: d.seat, what: d.what, extra: d.extra ?? undefined, at: Date.parse(d.at) })) });

/** `fini` is 0 until the friend has opened the link: nobody has met it yet. */
export const mine = async () => (await call<Row[]>("pal_mine", {})).map(read);
export const begin = (knack: Calm) => call<Waiting>("pal_begin", { my_knack: knack });
/** A fresh link. The one before stops working. */
export const inviteAgain = (pal: string) => call<string>("pal_invite", { which: pal });
/** Which knacks are taken, or null when the link has been used or is too old. */
export const lookAt = (code: string) => call<{ taken: Calm[] } | null>("pal_look", { code });
export const join = (code: string, knack: Calm) => call<string>("pal_join", { code, my_knack: knack });
export const send = (pal: string, what: What, extra?: string) => call<void>("pal_do", { which: pal, what, extra: extra ?? null });
/** You each keep it: yours carries on with you, and theirs with them. */
export const part = (pal: string) => call<void>("pal_part", { which: pal });
