/** What a Finiboo has written down about its person. Three kinds: lasting facts, what is going on lately, and things with
 *  a day. The last two are deleted once they are stale. Pure rules; the store is src/state/chatMemoryStore.ts. */
import type { Written } from "../../api/_lib/keep.js";

export type Note = {
  id: string; kind: "fact" | "now" | "day"; text: string; at: number;
  /** When it last changed: the newer copy wins when two devices disagree. */
  edited: number;
  day?: string; /** What to say about it another time: how the day went, or how the thing is going. */ ask?: string; asked?: true;
  /** Deleted. Its words are gone too; only this is left, so another device doesn't bring it back. */
  gone?: true;
};
export type Book = { notes: Note[]; /** When it told them its secret. */ confessed?: number; /** Everything before this was deleted. */ cleared?: number };
/** Whether it may write things down: null until they have been asked. */
export type May = { yes: boolean; at: number } | null;

const DAY = 864e5, LATELY = 45 * DAY, AFTER = 14, MOST = 60, MOST_GONE = 300;
export const dayOf = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** Whole days from today to that day, in the player's own calendar. */
export const daysTo = (day: string, now: number) => Math.round((Date.parse(day) - Date.parse(dayOf(now))) / DAY);

const fresh = (n: Note, now: number) => n.gone || (n.kind === "day" ? daysTo(n.day!, now) >= -AFTER : n.kind === "now" ? now - n.edited < LATELY : true);
/** Stale notes go for good. Over the limit, the oldest go first. */
export function tidyBook(b: Book, now: number): Book {
  const since = b.cleared ?? 0, notes = b.notes.filter((n) => n.at > since && fresh(n, now)).sort((a, c) => c.edited - a.edited);
  return { ...b, confessed: b.confessed && b.confessed > since ? b.confessed : undefined, notes: [...notes.filter((n) => !n.gone).slice(0, MOST), ...notes.filter((n) => n.gone).slice(0, MOST_GONE)] };
}
export const kept = (b: Book | undefined, now: number): Note[] => (b ? tidyBook(b, now).notes.filter((n) => !n.gone) : []);

const same = (a: string, b: string) => a.toLowerCase().replace(/\W+/g, " ").trim() === b.toLowerCase().replace(/\W+/g, " ").trim();
const cross = (n: Note, now: number): Note => ({ id: n.id, kind: "fact", text: "", at: n.at, edited: now, gone: true });

/** The same thing in other words: "Has a maths test" and "Takes a maths test", both on Thursday. */
const long = (s: string): string[] => s.toLowerCase().match(/\p{L}{4,}/gu) ?? [];
export const alike = (a: { text: string; day?: string }, b: { text: string; day?: string }) =>
  same(a.text, b.text) || (!!a.day && a.day === b.day && long(a.text).some((w) => long(b.text).includes(w)));

/** `shown`: the notes as the Finiboo saw them, which the numbers it crosses out count from 1. */
export function write(b: Book, written: readonly Written[], shown: readonly Note[], now: number, id: () => string = () => crypto.randomUUID()): Book {
  let notes = b.notes;
  for (const w of written) {
    if (w.do === "drop") { const it = shown[w.n - 1]; if (it) notes = notes.map((n) => (n.id === it.id ? cross(n, now) : n)); continue; }
    const again = notes.find((n) => !n.gone && alike(n, w));
    const { do: _, ...what } = w;
    notes = again ? notes.map((n) => (n === again ? { ...n, ...what, edited: now } : n)) : [{ id: id(), ...what, at: now, edited: now }, ...notes];
  }
  return tidyBook({ ...b, notes }, now);
}
export const forget = (b: Book, id: string, now: number): Book => ({ ...b, notes: b.notes.map((n) => (n.id === id ? cross(n, now) : n)) });
export const correct = (b: Book, id: string, text: string, now: number): Book => ({ ...b, notes: b.notes.map((n) => { if (n.id !== id) return n; const { ask: _, ...rest } = n; return { ...rest, text, edited: now }; }) });
export const markAsked = (b: Book, id: string, now: number): Book => ({ ...b, notes: b.notes.map((n) => (n.id === id ? { ...n, asked: true, edited: now } : n)) });

/** Something they told it that is worth bringing back when they turn up, once each: a day that's over, then what was going on
 *  some days ago, then what it has known for a week or more. */
export const toAsk = (b: Book | undefined, now: number): Note | undefined => {
  const open = kept(b, now).filter((n) => n.ask && !n.asked), after = (kind: Note["kind"], days: number) => open.filter((n) => n.kind === kind && now - n.edited >= days * DAY).sort((a, c) => a.edited - c.edited)[0];
  return open.filter((n) => n.kind === "day" && daysTo(n.day!, now) < 0).sort((a, c) => (a.day! < c.day! ? 1 : -1))[0] ?? after("now", 2) ?? after("fact", 6);
};

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** A note as the Finiboo reads it, with how long ago or how soon worked out for it. */
export function readOut(n: Note, now: number): string {
  if (n.kind !== "day") { const d = Math.floor((now - n.edited) / DAY); return `${n.text} (${n.kind === "now" ? "going on lately, " : ""}told you ${d < 1 ? "today" : d === 1 ? "yesterday" : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`})`; }
  const d = daysTo(n.day!, now), on = WEEKDAY[new Date(`${n.day}T12:00:00`).getDay()];
  const when = d === 0 ? "that's TODAY" : d === 1 ? "that's tomorrow" : d > 1 ? `on ${on}, in ${d} days` : d === -1 ? "that was yesterday" : `that was on ${on}, ${-d} days ago`;
  return `${n.text} (${when}${d < 0 ? (n.asked ? ", and you've asked how it went" : ", and you haven't heard how it went") : ""})`;
}
/** Today and the week ahead, so "on Thursday" gets the right date. */
export const weekAhead = (now: number) => Array.from({ length: 8 }, (_, i) => { const at = new Date(now); at.setDate(at.getDate() + i); return `${i ? "" : "today is "}${WEEKDAY[at.getDay()]} ${dayOf(at.getTime())}`; }).join(", ");

/** The two copies of one book, joined: nothing deleted on one device comes back from the other. */
export function joinBooks(a: Book, b: Book, now: number): Book {
  const by = new Map(a.notes.map((n) => [n.id, n]));
  for (const n of b.notes) { const mine = by.get(n.id); if (!mine || n.edited > mine.edited) by.set(n.id, n); }
  const later = (x?: number, y?: number) => Math.max(x ?? 0, y ?? 0) || undefined;
  return tidyBook({ notes: [...by.values()], confessed: later(a.confessed, b.confessed), cleared: later(a.cleared, b.cleared) }, now);
}

/** The same words whatever order the database gives the keys back in. */
export const spelled = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

export function cleanBook(raw: unknown): Book {
  const r = raw as Partial<Book> | null, num = (v: unknown) => (typeof v === "number" && v > 0 ? v : undefined);
  const notes = (Array.isArray(r?.notes) ? r.notes : []).filter((n): n is Note => !!n && typeof n.id === "string" && Number.isFinite(n.at) && Number.isFinite(n.edited)
    && (n.gone === true || (typeof n.text === "string" && !!n.text && (n.kind === "fact" || n.kind === "now" || (n.kind === "day" && /^\d{4}-\d\d-\d\d$/.test(n.day ?? ""))))));
  return { notes, confessed: num(r?.confessed), cleared: num(r?.cleared) };
}
