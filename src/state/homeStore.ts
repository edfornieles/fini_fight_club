/** Everything at home for the player on this device: treats, gear, energy, closeness, the daily gift and jobs.
 *  The rules are src/world/home.ts, shared with the apps. energyStore, dailyStore and friendshipStore are views of this.
 *  Signed-in players have it saved to their account; stars earned here reach the balance once it is saved. */
import { create } from "zustand";
import { isOnline, supabase } from "../lib/supabase";
import type { Door } from "../world/account";
import { cleanHome, emptyHome, newHome, type Act, type Home, type Outcome } from "../world/home";
import { act, alone, cleanKept, joinHome, leaveHome, noTable, saveHome, settle, shown, type Kept } from "../world/homeSync";
import { pendingCredits, queueCredits, useAccount } from "./accountStore";
import { sendTrade } from "./tradeMat";

const owner = () => useAccount.getState().id ?? "guest";
const key = (o: string, thing: string) => `fini.account.${o}.${thing}`;
const read = (k: string): any => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };

/** What this browser kept before homes were shared. Those copies are left where they are. */
function oldHome(o: string): Home | null {
  const energy = read(key(o, "energy")), daily = read(key(o, "daily")), friend = read(key(o, "friendship")), dojo = read(`fini.dojo.v2.${o}`);
  if (!energy && !daily && !friend && !dojo?.bonds) return null;
  return cleanHome({
    begun: true,
    treats: energy?.pantry ?? newHome().treats, gear: energy?.gear, wearing: energy?.equipped, energy: energy?.energy, found: energy?.budGiftDay,
    close: friend?.care, fought: dojo?.bonds, visited: friend?.visited, seen: friend?.lastSeen,
    today: { day: daily?.day ?? friend?.day, fed: friend?.day === (daily?.day ?? friend?.day) ? friend?.fedToday : {}, jobs: daily?.progress, paid: daily?.paid, bonus: daily?.bonus },
    gift: { day: daily?.lastClaim, streak: daily?.streak },
  });
}
/** `fresh` means nobody has played here yet, so an account that already has a home gains nothing from it. */
function load(o: string): { kept: Kept; fresh: boolean } {
  const kept = cleanKept(read(key(o, "home")));
  if (kept) return { kept, fresh: false };
  const old = oldHome(o);
  return { kept: alone(old ?? newHome()), fresh: !old };
}
const write = (o: string, kept: Kept) => { try { localStorage.setItem(key(o, "home"), JSON.stringify(kept)); } catch { /* storage full or blocked */ } };

type State = { owner: string; kept: Kept; fresh: boolean; home: Home; /** Goes up every minute, so energy refills on screen. */ tick: number };
const view = (o: string): Omit<State, "tick"> => { const { kept, fresh } = load(o); return { owner: o, kept, fresh, home: shown(kept) }; };
export const useHome = create<State>(() => ({ ...view(owner()), tick: 0 }));
useAccount.subscribe(() => { const o = owner(); if (o !== useHome.getState().owner) useHome.setState(view(o)); });
if (typeof window !== "undefined") setInterval(() => useHome.setState((s) => ({ tick: s.tick + 1 })), 60_000);

function keep(kept: Kept) {
  const o = useHome.getState().owner;
  write(o, kept);
  useHome.setState({ kept, fresh: false, home: shown(kept) });
}
/** Stars earned while there's no shared home go straight on the balance. */
function payHere() {
  const { kept, home } = useHome.getState();
  if (kept.joined || !home.owed.length) return;
  for (const o of home.owed) useAccount.getState().addStars(o.amount);
  keep(act(kept, { do: "paid", ids: home.owed.map((o) => o.id) }).kept);
}

/** This database has no table for homes. */
let off = false;
/** Another tab of this browser may have played since, so always start from what is stored. */
const freshen = () => {
  const s = useHome.getState(), stored = cleanKept(read(key(s.owner, "home")));
  if (stored && JSON.stringify(stored) !== JSON.stringify(s.kept)) useHome.setState({ kept: stored, fresh: false, home: shown(stored) });
};
export function atHome(what: Act): Outcome {
  freshen();
  const s = useHome.getState();
  // An account's things are handed over before anything new happens, so starting treats aren't handed over as earned ones.
  const { kept, outcome } = act(s.owner !== "guest" && isOnline && !off ? joinHome(s.kept, s.fresh) : s.kept, what);
  if (outcome.ok) { keep(kept); payHere(); soon(outcome.stars ? 0 : 800); }
  return outcome;
}

/** The signed-in player's id, or null. */
const player = () => { const { id, email } = useAccount.getState(); return id && email && useHome.getState().owner === id ? id : null; };
const door: Door = {
  url: import.meta.env.VITE_SUPABASE_URL ?? "",
  key: import.meta.env.VITE_SUPABASE_ANON_KEY ?? "",
  token: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
};
let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false, again = false, last = 0;
const queued = new Set<string>();

export async function syncHome(): Promise<void> {
  const id = player();
  if (!id || off) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    freshen();
    const { kept, fresh } = useHome.getState();
    if (!kept.joined) keep(joinHome(kept, fresh));
    do {
      const done = await saveHome(door, id, useHome.getState().kept.waiting);
      if (player() !== id) return; // signed out or switched while we waited; the deeds are still stored
      freshen();
      keep(settle(useHome.getState().kept, done));
    } while (useHome.getState().kept.waiting.length);
    last = Date.now();
    await collect(id);
    // Stars won or spent here should be right in the app too, whichever page this is.
    if (player() === id && pendingCredits(id).length) await sendTrade({ action: "view" }, true);
  } catch (e) {
    if (player() !== id) return;
    // The table isn't in this database: play on from this device, as before.
    if (noTable(e)) { off = true; keep(leaveHome(useHome.getState().kept)); payHere(); }
    /* otherwise offline: it's all stored here, and the next change or visit tries again */
  } finally {
    busy = false;
    if (again) { again = false; soon(); }
  }
}
/** Puts stars earned at home on the balance. Each has its own id, so the server counts it once whoever sends it. */
async function collect(id: string) {
  const owed = useHome.getState().home.owed;
  if (!owed.length) return;
  const waiting = new Set(pendingCredits(id).map((c) => c.id));
  queueCredits(id, owed.filter((o) => !waiting.has(o.id) && !queued.has(o.id)));
  for (const o of owed) queued.add(o.id);
  await sendTrade();
  const left = new Set(pendingCredits(id).map((c) => c.id)), ids = owed.map((o) => o.id).filter((x) => !left.has(x));
  if (player() !== id) return;
  if (ids.length) keep(act(useHome.getState().kept, { do: "paid", ids }).kept);
  soon(ids.length === owed.length ? 800 : 5000);
}
function soon(ms = 1500) {
  if (off || !player()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncHome(), ms);
}

if (isOnline && typeof window !== "undefined") {
  let who: string | null = null;
  const signedIn = () => { const now = player(); if (now !== who) { who = now; if (now) soon(50); } };
  useAccount.subscribe(signedIn);
  useHome.subscribe(signedIn);
  signedIn();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - last > 15_000) soon(50);
    if (document.visibilityState === "hidden" && useHome.getState().kept.waiting.length) void syncHome();
  });
}
/** Dev only, for "Start over". */
export const clearHome = () => { useHome.setState({ kept: alone(), fresh: true, home: emptyHome() }); keep(alone()); };
