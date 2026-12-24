/** A visit: your Fini carries a note to a friend, and carries their answer home.
 *  Everything travels after the # in the link, which browsers never send to a server, so we hold no copy.
 *  Anyone with the link can read or make one, so whatever comes out of it is treated as untrusted plain text. */
import { roster } from "./run/roster";

export const NOTE_MAX = 160;
export const NAME_MAX = 24;

export type Visit = {
  /** "out": arriving at a friend's. "home": back with the answer. */
  leg: "out" | "home";
  tokenId: number;
  finiName: string;
  /** Who wrote this note. */
  from: string;
  note: string;
  /** On the way home: the note it set out with. */
  before?: string;
};

const LINK = /(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|io|co|uk|app|xyz|ru|cn|info|link|me|ly|gg|boo|dev|shop|top)\b(?:\/\S*)?/gi;

/** Notes carry words, not web addresses: a stranger's link could otherwise borrow a cute face. */
export const hasLink = (text: string) => text.search(LINK) >= 0;

const clean = (v: unknown, max: number) =>
  typeof v !== "string" ? "" : Array.from(
    v.replace(LINK, "…").replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, " ").replace(/\s+/g, " ").trim(),
  ).slice(0, max).join("");

export function packVisit(v: Visit): string {
  const row = [v.leg === "home" ? 1 : 0, v.tokenId, clean(v.finiName, NAME_MAX), clean(v.from, NAME_MAX), clean(v.note, NOTE_MAX), clean(v.before, NOTE_MAX)];
  let bytes = "";
  for (const b of new TextEncoder().encode(JSON.stringify(row))) bytes += String.fromCharCode(b);
  return "v1." + btoa(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Reads the part after #. Null for anything that isn't a proper visit. */
export function readVisit(hash: string): Visit | null {
  const m = hash.match(/^#?v1\.([\w-]{1,4000})$/);
  if (!m) return null;
  try {
    const raw = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    const row: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (!Array.isArray(row)) return null;
    const fini = roster.find((f) => f.tokenId === row[1]);
    const note = clean(row[4], NOTE_MAX);
    if (!fini || !note || (row[0] !== 0 && row[0] !== 1)) return null;
    const before = clean(row[5], NOTE_MAX);
    return {
      leg: row[0] ? "home" : "out",
      tokenId: fini.tokenId,
      finiName: clean(row[2], NAME_MAX) || fini.name,
      from: clean(row[3], NAME_MAX) || "A friend",
      note,
      ...(before ? { before } : {}),
    };
  } catch {
    return null;
  }
}

/** The path holds only which Fini it is, so chat apps can show its picture. */
export const visitLink = (origin: string, v: Visit) => `${origin}/visit/${v.tokenId}#${packVisit(v)}`;

export const whatsAppLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
