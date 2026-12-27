/** Saves what happens at home (home.ts) to the player's account. Each device keeps a `Kept` in its own storage:
 *  the account's copy as it last saw it, and the deeds it hasn't saved yet. */
import { ask, WorldError, type Door } from "./account";
import { apply, cleanHome, deed, emptyHome, newHome, type Act, type Deed, type Home, type Outcome } from "./home";

export type Kept = {
  home: Home;
  /** Deeds waiting to be saved to the account, oldest first. Always empty while signed out. */
  waiting: Deed[];
  /** True once this device's things have been handed to the account. */
  joined: boolean;
};
export const alone = (home: Home = newHome()): Kept => ({ home, waiting: [], joined: false });
export function cleanKept(raw: unknown): Kept | null {
  const r = raw as Partial<Kept> | null;
  if (!r || typeof r !== "object" || !r.home) return null;
  const waiting = Array.isArray(r.waiting) ? r.waiting.filter((d) => d && typeof d.id === "string" && Number.isFinite(d.at)) : [];
  return { home: cleanHome(r.home), waiting, joined: r.joined === true };
}

const replay = (home: Home, deeds: Deed[]) => deeds.reduce((h, d) => apply(h, d).home, home);
/** What to show: the account's copy with this device's news on top. */
export const shown = (k: Kept): Home => replay(k.home, k.waiting);

/** Do something. Signed out it is done at once; joined to an account it also waits to be saved. */
export function act(k: Kept, what: Act, at = Date.now()): { kept: Kept; outcome: Outcome } {
  const d = deed(what, at), outcome = apply(shown(k), d);
  if (!outcome.ok) return { kept: k, outcome };
  return { kept: k.joined ? { ...k, waiting: [...k.waiting, d] } : { ...k, home: outcome.home }, outcome };
}

/** Signed in for the first time on this device: hand over what it has. `fresh` if it was never played on. */
export function joinHome(k: Kept, fresh: boolean): Kept {
  if (k.joined) return k;
  return { home: emptyHome(), waiting: [deed({ do: "bring", home: { ...k.home, counted: [] }, fresh })], joined: true };
}
/** The account can't keep it after all: carry on with this device alone. */
export const leaveHome = (k: Kept): Kept => (k.joined ? { home: shown(k), waiting: [], joined: false } : k);

/** The table isn't in the database yet. */
export const noTable = (e: unknown) => e instanceof WorldError && (e.code === "PGRST205" || e.code === "42P01");

const TABLE = "/rest/v1/fini_home", BATCH = 60;
/** Saves up to 60 waiting deeds and reads the account's latest. Give the answer to `settle`. A save only lands on the
 *  version it was worked out from; if another device got there first, this starts again from what that one saved. */
export async function saveHome(door: Door, player: string, waiting: Deed[]): Promise<{ home: Home; saved: string[] }> {
  const deeds = waiting.slice(0, BATCH), saved = deeds.map((d) => d.id);
  for (let tries = 0; tries < 5; tries++) {
    const [row] = await ask(door, "GET", `${TABLE}?select=home,version&player=eq.${player}`);
    const was = row ? cleanHome(row.home) : emptyHome(), home = replay(was, deeds);
    if (home === was) return { home, saved };
    const body = { home, version: (row?.version ?? 0) + 1, updated_at: new Date().toISOString() };
    try {
      const landed = row
        ? await ask(door, "PATCH", `${TABLE}?player=eq.${player}&version=eq.${row.version}&select=version`, body, "return=representation")
        : await ask(door, "POST", `${TABLE}?select=version`, { player, ...body }, "return=representation");
      if (landed?.length) return { home, saved };
    } catch (e) {
      if (!(e instanceof WorldError) || e.code !== "23505") throw e; // someone else just made the row
    }
  }
  throw new WorldError("offline", "Too busy");
}
/** What was done while saving stays waiting. */
export const settle = (k: Kept, done: { home: Home; saved: string[] }): Kept => ({ ...k, home: done.home, waiting: k.waiting.filter((d) => !done.saved.includes(d.id)) });
