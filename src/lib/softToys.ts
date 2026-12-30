/** "Should we make them as soft toys?", on the last card of Honey Trap (0058_soft_toys.sql). Only people past the 16+ question get here.
 *  A vote is one more on a count: no account, address or device goes with it, so this doesn't use the shared Supabase client, which would send a
 *  signed-in player's token along. The email is separate, optional, and for one message only. Told to people on /privacy: keep the two in step. */
export const TOYS = ["aliboo", "jenboo", "pair"] as const;
export type Toy = (typeof TOYS)[number];
const KEY = "fini.softtoy.v1", isToy = (t: unknown): t is Toy => TOYS.includes(t as Toy);

/** What this browser voted for, or null. */
export function wanted(): Toy | null {
  try { const t = localStorage.getItem(KEY); return isToy(t) ? t : null; } catch { return null; }
}
const ask = (what: string, body: object) =>
  fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/${what}`, {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, "content-type": "application/json" }, body: JSON.stringify(body),
  });

let mine: Toy | null = null;
/** One vote for each browser. True when it's in, also when it already was. */
export async function wantToy(toy: string): Promise<boolean> {
  if (!isToy(toy)) return false;
  if (mine ?? wanted()) return true;
  mine = toy; // first, so a second press doesn't count twice
  const ok = await ask("toy_vote", { which: toy }).then((r) => r.ok, () => false);
  if (!ok) { mine = null; return false; }
  try { localStorage.setItem(KEY, toy); } catch { /* blocked: known until the page closes */ }
  return true;
}
/** "bad": not an address. "later": it couldn't be saved. */
export async function tellMe(email: string, toy: string): Promise<"ok" | "bad" | "later"> {
  const mail = String(email ?? "").trim();
  if (mail.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return "bad";
  if (!isToy(toy)) return "later";
  return ask("toy_news_join", { address: mail, which: toy }).then((r) => (r.ok ? "ok" : "later"), () => "later" as const);
}
