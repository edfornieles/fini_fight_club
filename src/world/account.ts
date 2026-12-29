/** One player, everywhere. What fini.boo and every Finiboo app share: cards, stars, the favourite and names.
 *  Cards and stars live on the server (dojo_mat). The favourite and names live on the player's own account.
 *  Plain fetch and no stored state, so an app can keep the session wherever suits it. */
import { cleanBond, MAX_NAME, mergeNames } from "../game/bond";
import { roster } from "../game/run/roster";
import { START } from "./packs";

/** `token` gives a fresh access token, or null when signed out. `key` is the public one the website uses. */
export type Door = { url: string; key: string; token: () => Promise<string | null>; fetch?: typeof fetch };
export type World = {
  id: string;
  email: string;
  /** The first three are the battle team. */
  cards: number[];
  /** Theirs too, but newer than this version of the app or page knows. */
  newer?: number[];
  stars: number;
  /** One of `cards`, or 0 with no cards yet. */
  favourite: number;
  names: Record<string, string>;
};
export type Phone = { cards: number[]; favourite: number; names: Record<string, string> };

/** `signed-out`: ask them to sign in. `offline`: carry on with what the device has. `refused`: the server said no.
 *  `website-first`: they play on fini.boo, but it hasn't saved their collection yet. Opening it once does that. */
export type Trouble = "signed-out" | "offline" | "refused" | "website-first";
export class WorldError extends Error {
  /** `code` is the database's own, when it sent one. */
  constructor(readonly trouble: Trouble, message: string = trouble, readonly code = "") { super(message); }
}

export const PACK_STARS = 250;
export const WELCOME_STARS = 100;
const TEAM = 3;
const known = new Set(roster.map((f) => f.tokenId));
/** Real Finiboos, each once, in order. */
export const cleanCards = (ids: unknown): number[] => (Array.isArray(ids) ? [...new Set(ids as number[])].filter((id) => known.has(id)) : []);
export const cleanNames = (names: unknown) => cleanBond({ names }).names;

/** The account's favourite if they still own it. Someone always is, once there are cards. */
export function favouriteOf(chosen: unknown, cards: number[], otherwise = 0): number {
  return [chosen, otherwise, cards[0]].find((id): id is number => typeof id === "number" && cards.includes(id)) ?? 0;
}

export async function ask(door: Door, method: string, path: string, body?: unknown, prefer?: string): Promise<any> {
  const token = await door.token();
  if (!token) throw new WorldError("signed-out");
  let res: Response, out: any;
  try {
    res = await (door.fetch ?? fetch)(door.url + path, {
      method,
      headers: { apikey: door.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    out = await res.json().catch(() => null);
  } catch {
    throw new WorldError("offline");
  }
  if (res.ok) return out;
  if (res.status === 401 || out?.message === "Sign in again") throw new WorldError("signed-out");
  throw new WorldError(res.status >= 500 || res.status === 429 ? "offline" : "refused", out?.message ?? `HTTP ${res.status}`, out?.code ?? "");
}

type Person = { id: string; email: string; about: Record<string, unknown> };
async function person(door: Door): Promise<Person> {
  const u = await ask(door, "GET", "/auth/v1/user");
  return { id: u.id, email: u.email ?? "", about: u.user_metadata ?? {} };
}
/** Only the parts named are replaced; the rest of the account stays as it is. */
const note = (door: Door, data: Record<string, unknown>) => ask(door, "PUT", "/auth/v1/user", { data });

type Club = { cards: number[]; newer?: number[]; stars: number };
const club = async (door: Door, id: string, args: Record<string, unknown> = {}): Promise<Club> => {
  const r = await ask(door, "POST", "/rest/v1/rpc/dojo_mat", { account: id, action: "view", ...args });
  return { cards: cleanCards(r.cards), newer: (r.cards as number[]).filter((id) => !known.has(id)), stars: r.stars };
};
/** Null when the account has no collection yet. */
async function clubIfAny(door: Door, id: string): Promise<Club | null> {
  try {
    return await club(door, id);
  } catch (e) {
    if (e instanceof WorldError && e.message === "Check your team") return null;
    throw e;
  }
}
const world = (p: Person, c: Club): World => {
  const names = cleanNames(p.about.names);
  return { id: p.id, email: p.email, ...c, favourite: favouriteOf(p.about.bestBud, c.cards), names };
};

/** How things stand now. Call it when the app opens or comes back. */
export async function look(door: Door): Promise<World> {
  const p = await person(door);
  return world(p, (await clubIfAny(door, p.id)) ?? { cards: [], stars: 0 });
}

/** Just signed in. A new account takes in everything on the device. An account that already has cards keeps its own,
 *  and `brought` is false: keep the device's cards for when they sign out, and say so. */
export async function join(door: Door, phone: Phone): Promise<{ world: World; brought: boolean }> {
  const p = await person(door);
  const mine = cleanCards(phone.cards);
  let c = await clubIfAny(door, p.id), brought = false;
  if (!c) {
    // Their website cards may only be in that browser. Starting a collection here would shut those out for good.
    if (cleanCards(p.about.starters).length) throw new WorldError("website-first");
    if (mine.length < TEAM) return { world: world(p, { cards: [], stars: 0 }), brought };
    const first = favouriteOf(phone.favourite, mine);
    c = await club(door, p.id, { initial: [first, ...mine.filter((id) => id !== first)].slice(0, START.cards), balance: WELCOME_STARS });
    brought = mine.every((id) => c!.cards.includes(id));
  }
  const names = mergeNames(cleanNames(phone.names), cleanNames(p.about.names), null, c.cards.map(String));
  // `starters` tells the website this player has already opened their first pack.
  const about = { starters: c.cards.slice(0, TEAM), bestBud: c.newer?.includes(p.about.bestBud as number) ? p.about.bestBud : favouriteOf(p.about.bestBud, c.cards, phone.favourite), names };
  await note(door, about);
  return { world: world({ ...p, about }, c), brought };
}

/** Any Finiboo they own can be the favourite, and it can change at any time. */
export async function chooseFavourite(door: Door, now: World, fini: number): Promise<World> {
  if (!now.cards.includes(fini)) throw new WorldError("refused", "Not one of yours");
  await note(door, { bestBud: fini });
  return { ...now, favourite: fini };
}

/** An empty name goes back to the Finiboo's own. */
export async function rename(door: Door, now: World, fini: number, name: string): Promise<World> {
  const names = cleanNames((await person(door)).about.names); // another device may have named someone since
  const plain = name.trim().slice(0, MAX_NAME);
  if (plain) names[fini] = plain;
  else delete names[fini];
  await note(door, { names });
  return { ...now, names };
}

/** Three new Finiboos for 250 stars, drawn by the server. If its answer gets lost on the way, this looks again
 *  instead of asking twice, so nobody pays for two packs. */
export async function openPack(door: Door, now: World): Promise<{ world: World; added: number[] }> {
  const fresh = (c: Club) => ({ world: { ...now, ...c, favourite: favouriteOf(now.favourite, c.cards) }, added: c.cards.filter((id) => !now.cards.includes(id)) });
  try {
    return fresh(await club(door, now.id, { action: "pack" }));
  } catch (e) {
    if (!(e instanceof WorldError) || e.trouble !== "offline") throw e;
    const after = fresh(await club(door, now.id));
    if (!after.added.length) throw e;
    return after;
  }
}

/** Adds stars earned at home (home.ts) to the balance. The server counts each one once, however often it's sent. */
export async function cashIn(door: Door, now: World, owed: { id: string; amount: number }[]): Promise<World> {
  return owed.length ? { ...now, ...(await club(door, now.id, { credits: owed })) } : now;
}

/** The 3D files they sent us (0055), for the same reason. One we said yes to can only be removed once it has been taken back. */
async function takeBackThings(door: Door, id: string): Promise<void> {
  let sent: { id: number }[];
  try {
    sent = await ask(door, "GET", "/rest/v1/library_entries?select=id");
  } catch (e) {
    if (e instanceof WorldError && ["PGRST205", "42P01"].includes(e.code)) return; // 0055 isn't live yet, so there are none
    throw e;
  }
  for (const entry of sent) await ask(door, "POST", "/rest/v1/rpc/library_take_back", { entry: entry.id });
  const files: { name: string }[] = await ask(door, "POST", "/storage/v1/object/list/library-things", { prefix: `${id}/`, limit: 1000 });
  if (files.length) await ask(door, "DELETE", "/storage/v1/object/library-things", { prefixes: files.map((f) => `${id}/${f.name}`) });
}

/** The whole account, on every device and for good (supabase/migrations/0051). False when the server can't do it yet.
 *  The pictures sent with a game (0046) go first, because only their owner may remove them (0054) and the database can't reach the files. */
export async function deleteAccount(door: Door): Promise<boolean> {
  const { id } = await person(door);
  await ask(door, "DELETE", "/storage/v1/object/game-pictures", { prefixes: Array.from({ length: 10 }, (_, place) => `${id}/${place}`) });
  await takeBackThings(door, id);
  try {
    await ask(door, "POST", "/rest/v1/rpc/delete_my_account", {});
    return true;
  } catch (e) {
    if (e instanceof WorldError && e.code === "PGRST202") return false;
    throw e;
  }
}
