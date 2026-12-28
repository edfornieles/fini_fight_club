/**
 * Player account for cute mode: Google or an email magic link (both Supabase
 * auth, no password), or "this device only" to start right away.
 *
 * Each account is dealt ten random Finis once and keeps three. The hand and the
 * choice live in localStorage; signed-in players also get the three saved to
 * their Supabase user, so another device picks them up.
 */
import { create } from "zustand";
import { isBestBud, restoreBestBud, clearBestBud } from "./bestBud";
import type { User } from "@supabase/supabase-js";
import { ordinary, roster } from "../game/run/roster";
import { rarityForFini, type RarityId } from "../lib/packRarity";
import { drawCards, drawOnDevice, MOST_CARDS, START } from "../world/packs";
import { supabase, isOnline } from "../lib/supabase";

export const HAND_SIZE = 10;
export const PICKS = 3;
export const MAX_BENCH = MOST_CARDS - 3;
export const PACK_COST_STARS = 250;
export const BONUS_PACK_SIZE = 3;
export const WELCOME_STARS = 100;
export const STARS_BY_RARITY: Record<RarityId, number> = {
  common: 40,
  uncommon: 65,
  rare: 90,
  ultra: 160,
  mythic: 260,
};
const GUEST = "guest";
const ACTIVE_KEY = "fini.account.active";
const recordKey = (id: string) => `fini.account.${id}.v1`;

type SavedAccount = { hand: number[]; starters: number[] | null; bench?: number[]; stars?: number };

const known = new Set(roster.map((f) => f.tokenId));
function validIds(ids: unknown, count: number): number[] | null {
  if (!Array.isArray(ids) || ids.length !== count || new Set(ids).size !== count) return null;
  return ids.every((id) => known.has(id)) ? (ids as number[]) : null;
}
function validBench(ids: unknown, starters: number[] | null): number[] {
  if (!Array.isArray(ids)) return [];
  const activeSet = new Set(starters ?? []);
  const out: number[] = [];
  for (const id of ids) {
    if (typeof id === "number" && known.has(id) && !activeSet.has(id) && !out.includes(id)) {
      out.push(id);
      if (out.length >= MAX_BENCH) break;
    }
  }
  return out;
}

function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ten random Finis, with at least two of each role so any team is possible. */
export function dealHand(): number[] {
  const sure = (["tank", "striker", "healer"] as const).flatMap((role) => drawCards(ordinary.filter((f) => f.role === role), 2));
  const rest = drawCards(ordinary.filter((f) => !sure.includes(f)), HAND_SIZE - sure.length);
  return shuffle([...sure, ...rest]).map((f) => f.tokenId);
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* Storage can be disabled; carry on in memory. */
  }
}
function load(id: string): SavedAccount | null {
  try {
    const saved = JSON.parse(read(recordKey(id)) ?? "null");
    const hand = validIds(saved?.hand, HAND_SIZE);
    const starters = validIds(saved?.starters, PICKS);
    return (
      hand && {
        hand,
        starters,
        bench: validBench(saved?.bench, starters),
        stars: typeof saved?.stars === "number" && saved.stars >= 0 ? saved.stars : WELCOME_STARS,
      }
    );
  } catch {
    return null;
  }
}
function openAccount(id: string): SavedAccount {
  const account = load(id) ?? { hand: dealHand(), starters: null, bench: [], stars: WELCOME_STARS };
  write(recordKey(id), JSON.stringify(account));
  write(ACTIVE_KEY, id);
  return account;
}

const DOWN = "Sign-in isn't available right now. You can still start on this device.";

/** Google sign-in leaves the site, so make sure there is somewhere to go first. */
async function googleReady(): Promise<boolean> {
  if (!isOnline) return false;
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
      signal: AbortSignal.timeout(6000),
    });
    return res.ok && (await res.json())?.external?.google === true;
  } catch {
    return false;
  }
}

type AccountState = {
  id: string | null;
  email: string | null;
  hand: number[];
  starters: number[] | null;
  bench: number[];
  stars: number;
  /** Leaves for Google. Resolves to an error message only if it can't. */
  withGoogle: () => Promise<string | null>;
  /** Email a sign-in link. Resolves to an error message, or null when sent. */
  sendLink: (email: string) => Promise<string | null>;
  playOnThisDevice: () => void;
  redealGuestPack: () => void;
  /** Choose the team of three. `rest` are other cards from the same pack that go in the binder. */
  keep: (ids: number[], rest?: number[]) => void;
  swapWithBench: (activeId: number, benchId: number) => void;

  releaseToStars: (benchId: number) => number;
  addStars: (amount: number) => void;
  buyBonusPack: () => number[];
  /** Spend ⭐ in the Pantry shop. False if there aren't enough. */
  spendStars: (amount: number) => boolean;
  logOut: () => Promise<void>;
  /** Dev only: wipe this account's team and best bud so sign-up can be tested again. */
  startOver: () => Promise<void>;
};

const activeId = read(ACTIVE_KEY);
const active = activeId ? load(activeId) : null;

export const useAccount = create<AccountState>((set, get) => ({
  id: active ? activeId : null,
  email: null,
  hand: active?.hand ?? [],
  starters: active?.starters ?? null,
  bench: active?.bench ?? [],
  stars: active?.stars ?? WELCOME_STARS,

  async withGoogle() {
    if (!(await googleReady())) return DOWN;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/start" },
    });
    return error ? DOWN : null;
  },

  async sendLink(email) {
    if (!isOnline) return DOWN;
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin + "/start" },
      });
      if (!error) return null;
      if (error.status === 429) return "Too many links requested. Wait a few minutes and try again.";
      return error.status && error.status < 500 ? error.message : DOWN;
    } catch {
      return DOWN;
    }
  },

  playOnThisDevice() {
    set({ id: GUEST, email: null, ...openAccount(GUEST) });
  },

  redealGuestPack() {
    if (get().email) return;
    const fresh: SavedAccount = { hand: dealHand(), starters: null };
    write(recordKey(GUEST), JSON.stringify(fresh));
    write(ACTIVE_KEY, GUEST);
    set({ id: GUEST, email: null, ...fresh });
  },

  keep(ids, rest = []) {
    const { id, hand, email, stars } = get();
    const starters = validIds(ids, PICKS);
    if (!id || !starters || get().starters || !starters.every((x) => hand.includes(x))) return;
    const bench = validBench([...get().bench, ...rest.filter((x) => hand.includes(x))], starters);
    write(recordKey(id), JSON.stringify({ hand, starters, bench, stars }));
    set({ starters, bench });
    if (email) void saveToUser(starters);
  },

  swapWithBench(activeId, benchId) {
    const { id, hand, starters, bench, stars, email } = get();
    if (id !== GUEST || !starters) return;
    const ai = starters.indexOf(activeId);
    const bi = bench.indexOf(benchId);
    if (ai < 0 || bi < 0) return;
    const nextStarters = [...starters];
    const nextBench = [...bench];
    nextStarters[ai] = benchId;
    nextBench[bi] = activeId;
    write(recordKey(id), JSON.stringify({ hand, starters: nextStarters, bench: nextBench, stars }));
    set({ starters: nextStarters, bench: nextBench });
    if (email) void saveToUser(nextStarters);
  },

  releaseToStars(benchId) {
    const { id, hand, starters, bench, stars } = get();
    if (id !== GUEST || !starters || !bench.includes(benchId) || isBestBud(id, benchId)) return 0;
    const f = roster.find((x) => x.tokenId === benchId);
    if (!f) return 0;
    const reward = STARS_BY_RARITY[rarityForFini(f).id];
    const nextBench = bench.filter((x) => x !== benchId);
    const nextStars = stars + reward;
    write(recordKey(id), JSON.stringify({ hand, starters, bench: nextBench, stars: nextStars }));
    set({ bench: nextBench, stars: nextStars });
    return reward;
  },

  addStars(amount) {
    const { id, hand, starters, bench, stars } = get();
    if (!amount || amount <= 0) return;
    if (id && id !== GUEST)
      write(
        creditKey(id),
        JSON.stringify([...pendingCredits(id), ...inParts(Math.round(amount)).map((part) => ({ id: crypto.randomUUID(), amount: part }))]),
      );
    const nextStars = stars + Math.round(amount);
    if (id) write(recordKey(id), JSON.stringify({ hand, starters, bench, stars: nextStars }));
    set({ stars: nextStars });
  },

  spendStars(amount) {
    const { id, hand, starters, bench, stars } = get();
    if (!id || amount <= 0 || stars < amount) return false;
    // Signed-in players: the spend travels to the server with their next sync, like earned stars do.
    if (id !== GUEST)
      write(creditKey(id), JSON.stringify([...pendingCredits(id), { id: crypto.randomUUID(), amount: -Math.round(amount) }]));
    const nextStars = stars - amount;
    write(recordKey(id), JSON.stringify({ hand, starters, bench, stars: nextStars }));
    set({ stars: nextStars });
    return true;
  },

  buyBonusPack() {
    const { id, hand, starters, bench, stars } = get();
    // Guests, and signed-in players while the online trade service is away, open packs on this device.
    if (!id || !starters || stars < PACK_COST_STARS) return [];
    if (roomFor(id, starters.length + bench.length) < BONUS_PACK_SIZE) return [];
    const added = drawOnDevice([...starters, ...bench], BONUS_PACK_SIZE);
    if (!added.length) return [];
    const nextBench = [...bench, ...added];
    const nextStars = stars - PACK_COST_STARS;
    write(recordKey(id), JSON.stringify({ hand, starters, bench: nextBench, stars: nextStars }));
    set({ bench: nextBench, stars: nextStars });
    return added;
  },

  async startOver() {
    if (!import.meta.env.DEV) return;
    const { id, email } = get();
    if (!id) return;
    if (email) {
      const { error } = await supabase.auth.updateUser({ data: { starters: null, bestBud: null } });
      if (error) console.warn("[account] couldn't clear the saved team:", error.message);
    }
    clearBestBud(id);
    const fresh: SavedAccount = { hand: dealHand(), starters: null, bench: [], stars: WELCOME_STARS };
    write(recordKey(id), JSON.stringify(fresh));
    set({ ...fresh, bench: [], stars: WELCOME_STARS });
  },

  async logOut() {
    if (get().email) await supabase.auth.signOut({ scope: "local" });
    write(ACTIVE_KEY, null);
    set({ id: null, email: null, hand: [], starters: null, bench: [], stars: WELCOME_STARS });
  },
}));

async function saveToUser(starters: number[], bestBud?: number) {
  const { error } = await supabase.auth.updateUser({ data: bestBud ? { starters, bestBud } : { starters } });
  if (error) console.warn("[account] starters not saved to the account yet:", error.message);
}

/** Battles, the week's points, trophies and the cup they're in the middle of (dojoStore.ts), and what each driver has
 *  done in races (game/rally). The account store reads them again when it switches player, so this runs before that. */
function bringGames(id: string) {
  const move = (from: string, to: string, change = (saved: string) => saved) => {
    const saved = read(from);
    if (saved === null) return;
    if (read(to) === null) write(to, change(saved));
    write(from, null);
  };
  move(`fini.dojo.v2.${GUEST}`, `fini.dojo.v2.${id}`, (saved) => {
    // Teams still waiting to be shared were a guest's, and the server only takes a player's own.
    try { return JSON.stringify({ ...JSON.parse(saved), pendingGhosts: [] }); } catch { return saved; }
  });
  move(`fini.rally.closet.v1.${GUEST}`, `fini.rally.closet.v1.${id}`);
  let kept: string[] = [];
  try { kept = Object.keys(localStorage); } catch { /* blocked */ }
  for (const start of ["fini.rally.v1.", "fini.diary."])
    for (const k of kept) if (k.startsWith(`${start}${GUEST}.`)) move(k, start + id + k.slice(start.length + GUEST.length));
}

/** Playing first and signing in later must not cost anyone their Fini: move the rest of what
 *  this device kept for the guest to the new account. Returns the guest's best bud. */
function bringGuestThings(id: string): number | null {
  for (const thing of ["home", "friendship", "diary", "daily", "energy", "chatmemory", "awakened", "banner", "age", "episodes"]) {
    const from = `fini.account.${GUEST}.${thing}`, to = `fini.account.${id}.${thing}`;
    const saved = read(from);
    if (saved !== null && read(to) === null) write(to, saved);
    write(from, null);
  }
  bringGames(id);
  const bud = Number(read(`fini.account.${GUEST}.bestBud`));
  clearBestBud(GUEST);
  return bud || null;
}

function signedIn(user: User) {
  // Wallet sessions from the original build aren't email accounts.
  if (!user.email || user.user_metadata?.wallet) return;
  if (useAccount.getState().id === user.id && useAccount.getState().email) return;
  const account = openAccount(user.id);
  const saved = validIds(user.user_metadata?.starters, PICKS);
  if (saved && !account.starters) {
    account.starters = saved;
  } else if (!saved) {
    // First sign-in: bring along what was dealt or chosen on this device.
    const guest = load(GUEST);
    let guestBud: number | null = null;
    if (guest && !account.starters) {
      Object.assign(account, guest);
      guestBud = bringGuestThings(user.id);
    }
    const bud = guestBud && [...(account.starters ?? []), ...(account.bench ?? [])].includes(guestBud) ? guestBud : undefined;
    if (bud) restoreBestBud(user.id, bud);
    if (account.starters) setTimeout(() => void saveToUser(account.starters!, bud), 0);
    write(recordKey(GUEST), null);
  }
  write(recordKey(user.id), JSON.stringify(account));
  const bud = user.user_metadata?.bestBud;
  if (account.starters?.includes(bud) || account.bench?.includes(bud)) restoreBestBud(user.id, bud); // otherwise worldSync does, once the cards arrive
  useAccount.setState({ id: user.id, email: user.email, ...account });
  // Race times from before they logged in belong on the shared board too.
  setTimeout(() => void import("../lib/rallyBoard").then((board) => board.sendTimes(user.id)).catch(() => {}), 0);
}

if (isOnline) {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) signedIn(session.user);
  });
}

type Credit = { id: string; amount: number };
/** The most Stars the server takes in one credit (0040_bigger_star_rewards.sql). It refuses the whole sync over a bigger one. */
export const MOST_AT_ONCE = 400;
/** A reward as credits the server takes: a first win in a Hard race pays more than one can hold. */
const inParts = (amount: number) =>
  Array.from({ length: Math.ceil(amount / MOST_AT_ONCE) }, (_, i) => Math.min(MOST_AT_ONCE, amount - i * MOST_AT_ONCE));
const creditKey = (id: string) => recordKey(id) + ".credits";
const syncedKey = (id: string) => recordKey(id) + ".synced";
/** True once the server has taken over this account's cards; after that, packs must open on the server. */
export const serverOwnsCards = (id: string | null) => !!id && id !== GUEST && read(syncedKey(id)) === "1";
/** How many more cards fit. A device holds fewer than an account does. */
export const roomFor = (id: string | null, cards: number) => (serverOwnsCards(id) ? MOST_CARDS : START.cards) - cards;
export function pendingCredits(id: string): Credit[] {
  try {
    return JSON.parse(read(creditKey(id)) ?? "[]");
  } catch {
    return [];
  }
}
/** Stars that were earned with an id of their own (homeStore.ts), so the server can tell if they came twice. */
export function queueCredits(id: string, list: Credit[]) {
  const s = useAccount.getState();
  if (s.id !== id || id === GUEST || !list.length) return;
  write(creditKey(id), JSON.stringify([...pendingCredits(id), ...list]));
  const stars = s.stars + list.reduce((n, c) => n + c.amount, 0);
  write(recordKey(id), JSON.stringify({ hand: s.hand, starters: s.starters, bench: s.bench, stars }));
  useAccount.setState({ stars });
}
/** Drops what was spent here but not yet counted. The server's balance is the real one. */
export const forgiveSpending = (id: string) => write(creditKey(id), JSON.stringify(pendingCredits(id).filter((c) => c.amount > 0)));
export function applyCollection(id: string, cards: number[], balance: number, claimed: Credit[]) {
  const current = useAccount.getState();
  if (current.id !== id || !validIds(cards, cards.length) || cards.length < PICKS || cards.length > PICKS + MAX_BENCH) return;
  const left = pendingCredits(id).filter((c) => !claimed.some((v) => v.id === c.id));
  const stars = balance + left.reduce((n, c) => n + c.amount, 0);
  const starters = cards.slice(0, 3),
    bench = cards.slice(3);
  write(creditKey(id), JSON.stringify(left));
  write(syncedKey(id), "1");
  if (stars === current.stars && cards.join() === [...(current.starters ?? []), ...current.bench].join())
    return;
  write(recordKey(id), JSON.stringify({ hand: current.hand, starters, bench, stars }));
  useAccount.setState({ starters, bench, stars });
  if (current.starters?.join() !== starters.join()) void saveToUser(starters);
}
