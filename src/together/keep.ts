/** Where a shared Finiboo is kept. On the server (migration 0057) only the friends looking after it can read it, or
 *  what they say to each other. `pretend` keeps one on this device with both friends on it,
 *  for trying it out. */
import { supabase } from "../lib/supabase";
import { type Calm, type Deed, type Pal, recent, type What } from "./pal";
import { type Note } from "./talk";

/** `born`: a friend has said yes. `heard`: when a friend last said something. */
export type Shared = Pal & { me: number; born: boolean; heard: number };
export type Waiting = { id: string; code: string };

const KEY = "fini.together.try", FLOSS = 1207;
type Pretend = { pal: Pal; seen: number[]; notes: Note[]; read: number[] };
export const pretend = {
  start: (): Pretend => ({ pal: { id: "try", fini: FLOSS, friends: [{ seat: 0, nick: 0, knack: "hum" }, { seat: 1, nick: 1, knack: "cocoa" }], deeds: [] }, seen: [0, 0], notes: [], read: [0, 0] }),
  load(): Pretend {
    try { const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pretend | null; if (p?.pal?.friends?.length === 2 && Array.isArray(p.pal.deeds)) return { ...pretend.start(), ...p, pal: { ...p.pal, deeds: recent(p.pal.deeds) } }; } catch { /* blocked, or nonsense */ }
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
type Row = { id: string; fini: number | null; born: boolean; heard: string | null; me: number; friends: Pal["friends"]; deeds: { id: number; seat: number; what: What; at: string }[] };
const read = (r: Row): Shared => ({ id: r.id, fini: r.fini ?? 0, born: r.born, heard: r.heard ? Date.parse(r.heard) : 0, me: r.me, friends: r.friends, deeds: r.deeds.map((d): Deed => ({ id: String(d.id), seat: d.seat, what: d.what, at: Date.parse(d.at) })) });

/** `fini` is 0 if it's to be a new one and nobody has met it yet. */
export const mine = async () => (await call<Row[]>("pal_mine", {})).map(read);
/** Whether this account can start one. It's a closed test: everyone else needs a link from somebody who can. */
export const canStart = () => call<boolean>("pal_open", {});
/** With one of your own, or a new one for both of you. */
export const begin = (knack: Calm, ours: number | null) => call<Waiting>("pal_begin", { my_knack: knack, ours });
/** A fresh link. The one before stops working. */
export const inviteAgain = (pal: string) => call<string>("pal_invite", { which: pal });
/** Who needs looking after and which knacks are taken, or null when the link has been used or is too old. */
export const lookAt = (code: string) => call<{ fini: number | null; taken: Calm[] } | null>("pal_look", { code });
export const join = (code: string, knack: Calm) => call<string>("pal_join", { code, my_knack: knack });
export const send = (pal: string, what: What) => call<void>("pal_do", { which: pal, what });
/** You each keep it: yours carries on with you, and theirs with them. */
export const part = (pal: string) => call<void>("pal_part", { which: pal });

type Told = { off: boolean; mine_off: boolean; notes: { id: number; seat: number; kind: Note["kind"]; words: string | null; to: number | null; gone: boolean; at: string }[] };
export type Heard = { off: boolean; mineOff: boolean; notes: Note[] };
export const talk = (pal: string): Promise<Heard> => call<Told>("pal_talk", { which: pal }).then((t) => ({ off: t.off, mineOff: t.mine_off,
  notes: t.notes.map((n) => ({ id: String(n.id), seat: n.seat, kind: n.kind, text: n.words, to: n.to === null ? undefined : String(n.to), gone: n.gone, at: Date.parse(n.at) })) }));
export const tell = (pal: string, kind: Note["kind"], words: string, reply?: string) => call<void>("pal_say", { which: pal, kind, words, reply: reply ? Number(reply) : null });
export const unsay = (note: string) => call<void>("pal_unsay", { note: Number(note) });
export const report = (note: string) => call<void>("pal_report", { note: Number(note) });
export const hush = (pal: string, hushed: boolean) => call<void>("pal_hush", { which: pal, hushed });
