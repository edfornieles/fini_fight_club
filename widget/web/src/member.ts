/** Belonging to a fini.boo account. Signed out, nothing here runs and nothing leaves the phone. Signed in, the cards, stars,
 *  favourite, names and treats are the account's. What you link a Finiboo to and what you tell it always stay on the phone. */
import { create } from "zustand";
import { cashIn, chooseFavourite, deleteAccount, type Door, join, look, openPack, rename, WELCOME_STARS, type World, WorldError } from "../../../src/world/account";
import { deed, emptyHome, type Home } from "../../../src/world/home";
import { alone, joinHome, type Kept, leaveHome, noTable, saveHome, settle } from "../../../src/world/homeSync";
import { type Attempt, attempt, emailLink, finish, googleUrl, keeper, type Session, vouched } from "../../../src/world/session";
import { homeOf, onAct } from "./care";
import { FRESH, type Mine, useGame } from "./game";
import { call, inApp, onNative, status } from "./native";
import server from "./server.json";

const at = { url: server.url, key: server.key };
const BACK = "finiboo://signed-in";
/** Only in the app: a web page can't be come back to. */
export const canSignIn = inApp;

const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const put = (k: string, v: unknown) => (v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k));
// Kept apart from the saved game: a phone's backup takes the game, never the key to the account.
const door: Door = { ...at, token: keeper(at, () => get<Session>("session"), (s) => put("session", s)) };
export const signedIn = () => !!get("session");

type Member = { state: "" | "busy" | "sent" | "offline" | "website-first" | "failed" | "by-email" | "gone"; signed: boolean };
export const useMember = create<Member>(() => ({ state: "", signed: canSignIn && signedIn() }));
const say = (state: Member["state"]) => useMember.setState({ state, signed: signedIn() });

const mine = (): Mine => { const { finis, favourite, names, stars } = useGame.getState(); return { finis, favourite, names, stars }; };
const nothing = (): Home => ({ ...emptyHome(), begun: true });

/** The phone's own stars beyond the welcome ones, handed over in pieces the server will take. */
export function handOver(kept: Kept, stars: number): Kept {
  const owed = [...kept.home.owed];
  for (let left = stars - WELCOME_STARS; left > 0; left -= 400) owed.push({ id: crypto.randomUUID(), amount: Math.min(400, left) });
  return { ...kept, home: { ...kept.home, owed } };
}

async function bring(): Promise<World> {
  const g = useGame.getState(), own = mine();
  const { world, brought } = await join(door, { cards: own.finis, favourite: own.favourite, names: own.names });
  if (!world.cards.length) return world; // no pack opened anywhere yet
  const known = g.account, kept = known && known.id !== world.id ? alone(nothing()) : useGame.getState().kept;
  useGame.getState().set({
    account: { id: world.id, email: world.email },
    // Cards the account didn't take come back when you sign out.
    aside: brought || !own.finis.length ? null : own,
    kept: joinHome(brought ? handOver(kept, own.stars) : kept, !kept.home.counted.length),
    unsent: {},
  });
  return world;
}

let running: Promise<void> | null = null, again = false;
/** Send what's new here, and take what's new there. */
export function sync(): Promise<void> {
  if (!canSignIn || !signedIn()) return Promise.resolve();
  if (running) { again = true; return running; }
  return (running = round().finally(() => {
    running = null;
    if (again) { again = false; void sync(); }
  }));
}
async function round() {
  try {
    let world = useGame.getState().account ? await look(door) : await bring();
    if (!world.cards.length && useGame.getState().finis.length >= 3) world = await bring();
    if (!world.cards.length) return say("");
    if (useGame.getState().account?.id !== world.id) world = await bring();

    const { unsent } = useGame.getState();
    if (unsent.favourite && world.cards.includes(unsent.favourite)) world = await chooseFavourite(door, world, unsent.favourite);
    for (const [id, name] of Object.entries(unsent.names ?? {})) world = await rename(door, world, Number(id), name);
    useGame.getState().set({ unsent: later(unsent, useGame.getState().unsent) });

    try {
      do {
        const done = await saveHome(door, world.id, useGame.getState().kept.waiting);
        useGame.getState().set({ kept: settle(useGame.getState().kept, done) });
      } while (useGame.getState().kept.waiting.length);
      const { owed } = useGame.getState().kept.home;
      if (owed.length) {
        world = await cashIn(door, world, owed);
        const { kept } = useGame.getState(), paid = deed({ do: "paid", ids: owed.map((o) => o.id) });
        useGame.getState().set({ kept: { ...kept, waiting: [...kept.waiting, paid] }, stars: world.stars });
        useGame.getState().set({ kept: settle(useGame.getState().kept, await saveHome(door, world.id, useGame.getState().kept.waiting)) });
      }
    } catch (e) {
      if (!noTable(e)) throw e;
      useGame.getState().set({ kept: leaveHome(useGame.getState().kept) });
    }
    take(world);
    say("");
  } catch (e) {
    const t = e instanceof WorldError ? e.trouble : "refused";
    say(t === "offline" ? "offline" : t === "website-first" ? "website-first" : t === "signed-out" ? "" : "failed");
  }
}
type Unsent = { favourite?: number; names?: Record<string, string> };
/** What changed again while the last lot was being sent. */
export function later(sent: Unsent, now: Unsent): Unsent {
  const names = Object.fromEntries(Object.entries(now.names ?? {}).filter(([id, n]) => sent.names?.[id] !== n));
  return { ...(now.favourite && now.favourite !== sent.favourite ? { favourite: now.favourite } : {}), ...(Object.keys(names).length ? { names } : {}) };
}
function take(world: World) {
  const g = useGame.getState(), names = { ...world.names, ...g.unsent.names };
  for (const id of Object.keys(names)) if (!names[id]) delete names[id];
  g.set({ finis: world.cards, newer: world.newer?.length ?? 0, stars: world.stars, names, favourite: g.unsent.favourite ?? world.favourite });
}

let soon: ReturnType<typeof setTimeout> | undefined;
const shortly = () => { if (!canSignIn || !signedIn()) return; clearTimeout(soon); soon = setTimeout(() => void sync(), 1500); };
onAct(shortly);

/** Your favourite and its names, here at once and on the account when it can. */
export function choose(favourite: number, more: object = {}) {
  const g = useGame.getState();
  g.set({ ...more, favourite, ...(signedIn() ? { unsent: { ...g.unsent, favourite } } : {}) });
  shortly();
}
export function callIt(fini: number, name: string) {
  const g = useGame.getState(), { [fini]: _, ...rest } = g.names;
  g.set({ names: name ? { ...rest, [fini]: name } : rest, ...(signedIn() ? { unsent: { ...g.unsent, names: { ...g.unsent.names, [fini]: name } } } : {}) });
  shortly();
}

/** Three new ones, drawn by the server. Null when it can't be reached. */
export async function packFromAccount(): Promise<number[] | null> {
  await sync();
  const g = useGame.getState();
  if (!g.account || useMember.getState().state) return null;
  try {
    const { world, added } = await openPack(door, { id: g.account.id, email: g.account.email, cards: g.finis, stars: g.stars, favourite: g.favourite, names: g.names });
    g.set({ stars: world.stars, newer: world.newer?.length ?? 0 });
    return added;
  } catch (e) {
    say(e instanceof WorldError && e.trouble === "offline" ? "offline" : "failed");
    return null;
  }
}

// ---- in and out
const newTry = async () => { const a = await attempt(); put("attempt", a); return a; };
export async function withGoogle() { location.href = googleUrl(at, BACK, await newTry()); }
/** iPhones have a way of their own, where the email address can stay hidden (Room.swift). */
export const hasApple = () => inApp && status().platform === "iphone";
export async function withApple() {
  say("busy");
  try {
    const { proof } = await attempt(), token = await call<string>("apple", { nonce: proof });
    if (!token) return say(""); // they changed their mind
    put("session", await vouched(at, "apple", token, proof));
    put("apple", true);
    await sync();
  } catch (e) { say(e instanceof WorldError && e.trouble === "offline" ? "offline" : "failed"); }
}
onNative((what) => { if (what === "left-apple" && get("apple")) void signOut(); });
export async function withEmail(email: string) {
  say("busy");
  try { await emailLink(at, email, BACK, await newTry()); say("sent"); } catch (e) { say(e instanceof WorldError && e.trouble === "offline" ? "offline" : "failed"); }
}
/** The phone's browser came back to the app. */
export async function cameBack(url: string) {
  const a = get<Attempt>("attempt");
  if (!canSignIn || !a || !url.startsWith(BACK)) return;
  say("busy");
  try {
    const s = await finish(at, url, a);
    put("attempt", null);
    if (!s) return say("");
    put("session", s);
    await sync();
  } catch (e) { say(e instanceof WorldError && e.trouble === "offline" ? "offline" : "failed"); }
}
/** The account keeps everything. The phone goes back to what it had aside, or to a new pack. Today's gift and jobs stay done. */
export async function signOut() {
  await sync();
  leave();
}
/** Deletes the account itself, for good. Nothing changes on the phone unless the server says it's done. */
export async function deleteForGood() {
  say("busy");
  await running;
  try {
    if (await deleteAccount(door)) { const apple = get("apple"); leave(); if (apple) say("gone"); }
    else say("by-email");
  } catch (e) { say(e instanceof WorldError && e.trouble === "offline" ? "offline" : "failed"); }
}
function leave() {
  const g = useGame.getState(), was = homeOf(g.kept), { gift, today, found, trip } = was;
  put("session", null);
  put("apple", null);
  g.set({ ...(g.aside ?? { finis: [], favourite: 0, names: {}, stars: FRESH.stars }), aside: null, account: null, newer: 0, unsent: {}, kept: alone({ ...nothing(), gift, today, found, trip }) });
  say("");
}
