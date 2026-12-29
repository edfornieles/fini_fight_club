/** What each Finiboo knows from talking with you. The last few lines of chat stay on this device. Its notes about you are
 *  only kept once you've said yes, and then also in your account when you're logged in (chatMemorySync.ts). */
import { create } from "zustand";
import type { Written } from "../../api/_lib/keep.js";
import { alike, cleanBook, correct, forget, joinBooks, kept, markAsked, spelled, tidyBook, write, type Book, type May, type Note } from "../game/notes";
import { newNames } from "../lib/newNames";
import { useAccount } from "./accountStore";

export type ChatLine = { role: "user" | "assistant"; text: string; at: number };
export type Mem = Book & { lines: ChatLine[] };
export type Memory = { may: May; byFini: Record<number, Mem> };

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string) => `fini.account.${o}.chatmemory`;
/** How far back one talk goes. */
const TALK = 30 * 60_000;
const EMPTY: Mem = { lines: [], notes: [] };

/** Before notes had kinds, a Finiboo's memory was { lines, facts: string[] } by token id. */
function clean(raw: unknown, now = Date.now()): Memory {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const old = !("byFini" in r), books = (old ? r : r.byFini) ?? {}, byFini: Memory["byFini"] = {};
  for (const [id, m] of Object.entries<any>(books)) {
    if (!m || typeof m !== "object") continue;
    const facts: string[] = Array.isArray(m.facts) ? m.facts.filter((f: unknown) => typeof f === "string") : [];
    const notes = facts.filter((f) => !/knows your secret/i.test(f)).map((text, i): Note => ({ id: crypto.randomUUID(), kind: "fact", text, at: now - i, edited: now - i }));
    const book = cleanBook(m);
    byFini[Number(id)] = { ...tidyBook({ ...book, notes: [...book.notes, ...notes] }, now), lines: Array.isArray(m.lines) ? m.lines.slice(-40) : [] };
  }
  const may = r.may && typeof r.may.yes === "boolean" && Number.isFinite(r.may.at) ? { yes: r.may.yes, at: r.may.at } : null;
  return { may: old ? null : may, byFini };
}
const load = (o: string): Memory => { try { return clean(JSON.parse(newNames(localStorage.getItem(key(o))) ?? "null")); } catch { return { may: null, byFini: {} }; } };

type State = Memory & {
  owner: string;
  /** Waiting for a yes: what one of them would like to write down. Not stored anywhere. */
  asking: { id: number; written: Written[]; shown: Note[] } | null;
  /** What one of them said first when you turned up, so it knows what your answer is about. Not stored either. */
  opened: { id: number; words: string } | null;
  add: (id: number, line: ChatLine) => void;
  learn: (id: number, written: Written[], shown: Note[], confessed: boolean) => void;
  /** Saying no, or changing it to no, also deletes every note. */
  allow: (yes: boolean) => void;
  forget: (id: number, note: string) => void;
  correct: (id: number, note: string, text: string) => void;
  asked: (id: number, note: Note) => void;
  /** Everything one of them remembers, or all of them. */
  clear: (id?: number) => void;
  /** What the account had, joined with what is here. */
  join: (theirs: { may: May; byFini: Record<string, unknown> }) => void;
};

export const useChatMemory = create<State>((set, get) => {
  const save = (next: Partial<Memory>) => { set(next); const { may, byFini, owner: o } = get(); try { localStorage.setItem(key(o), JSON.stringify({ may, byFini })); } catch { /* full */ } };
  const mem = (id: number): Mem => get().byFini[id] ?? EMPTY;
  const put = (id: number, m: Mem) => save({ byFini: { ...get().byFini, [id]: m } });
  // The last lines may say the same thing, so when a note goes or changes, they go too.
  const wiped = (byFini: Memory["byFini"], at: number) => Object.fromEntries(Object.keys(byFini).map((id) => [id, { lines: [], notes: [], cleared: at }]));
  return {
    owner: owner(),
    ...load(owner()),
    asking: null,
    opened: null,
    add: (id, line) => put(id, { ...mem(id), lines: [...mem(id).lines, line].slice(-40) }),
    learn: (id, written, shown, confessed) => {
      const now = Date.now(), { may } = get();
      if (confessed) put(id, { ...mem(id), confessed: now });
      if (!written.length || may?.yes === false) return;
      if (may) return put(id, { ...mem(id), ...write(mem(id), written, shown, now) });
      if (written.some((w) => w.do === "keep")) {
        const before = (get().asking?.id === id ? get().asking!.written : []).filter((b) => !written.some((w) => b.do === "keep" && w.do === "keep" && alike(b, w)));
        set({ asking: { id, written: [...before, ...written].slice(-6), shown } });
      }
    },
    allow: (yes) => {
      const now = Date.now(), { asking, byFini } = get();
      const next: Memory["byFini"] = yes ? byFini : wiped(byFini, now);
      // The first no, on the card, comes in the middle of a talk. Nothing was written down yet, so the talk itself goes on.
      if (!yes && asking && !get().may) next[asking.id] = { ...next[asking.id], lines: mem(asking.id).lines.filter((l) => now - l.at < TALK) };
      save({ may: { yes, at: now }, byFini: next });
      set({ asking: null });
      if (yes && asking) put(asking.id, { ...mem(asking.id), ...write(mem(asking.id), asking.written, asking.shown, now) });
    },
    forget: (id, note) => put(id, { ...mem(id), ...forget(mem(id), note, Date.now()), lines: [] }),
    correct: (id, note, text) => put(id, { ...mem(id), ...correct(mem(id), note, text, Date.now()), lines: [] }),
    asked: (id, note) => { put(id, { ...mem(id), ...markAsked(mem(id), note.id, Date.now()) }); },
    clear: (id) => { const now = Date.now(); if (id === undefined) save({ byFini: wiped(get().byFini, now) }); else put(id, { lines: [], notes: [], cleared: now }); },
    join: (theirs) => {
      const now = Date.now(), mine = get(), may = !theirs.may || (mine.may && mine.may.at >= theirs.may.at) ? mine.may : theirs.may;
      const byFini: Memory["byFini"] = { ...mine.byFini };
      for (const [id, raw] of Object.entries(theirs.byFini ?? {})) {
        const have = byFini[Number(id)] ?? EMPTY, book = joinBooks(have, cleanBook(JSON.parse(newNames(JSON.stringify(raw ?? null)))), now);
        byFini[Number(id)] = { ...book, lines: (book.cleared ?? 0) > (have.cleared ?? 0) ? have.lines.filter((l) => l.at > book.cleared!) : have.lines };
      }
      // A no, said anywhere, deletes what was written before it.
      if (may?.yes === false) for (const [id, m] of Object.entries(byFini)) byFini[Number(id)] = { ...tidyBook({ ...m, cleared: Math.max(m.cleared ?? 0, may.at) }, now), lines: may === mine.may ? m.lines : m.lines.filter((l) => l.at > may.at) }; // said here, allow() saw to the lines
      const next = { may, byFini };
      if (spelled(next) !== spelled({ may: mine.may, byFini: mine.byFini })) save(next);
    },
  };
});
useAccount.subscribe(() => { const o = owner(); if (o !== useChatMemory.getState().owner) useChatMemory.setState({ owner: o, ...load(o), asking: null, opened: null }); });
/** Another tab of this browser may have changed it. */
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { const { owner: o } = useChatMemory.getState(); if (e.key === key(o)) useChatMemory.setState(load(o)); });

export const notesOf = (id: number): Note[] => kept(useChatMemory.getState().byFini[id], Date.now());
