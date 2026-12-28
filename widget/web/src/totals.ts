/** Daily totals for the owner: how many people are new, and how many come back (supabase/migrations/0050_app_totals.sql).
 *
 *  Nobody is followed. This phone remembers the day it first opened the app and what it has already been counted for. The
 *  server only hears "add one to the people who first came on that day", with no account, code or token. Totals.java does the
 *  same for the widget, which someone may keep without ever opening the app.
 *  Only a released app counts (Status.counts), so tests and simulators never reach the live totals. People are told on the
 *  first screen and in the settings, where they can switch it off. */
import { useGame } from "./game";
import { inApp, status } from "./native";
import server from "./server.json";

const KEY = "totals", HOUR = 36e5, DAY = 864e5;
export type Counted = "new" | "spark" | "signed_in" | "next_day" | "week_later";
type Kept = { /** When this phone first opened it. */ at: number; /** That day, on this phone's calendar. */ day: string; done: Counted[] };

const day = (now: number) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const read = (): Kept | "before" | null => JSON.parse(localStorage.getItem(KEY) ?? "null");
const keep = (k: Kept | "before") => localStorage.setItem(KEY, JSON.stringify(k));

/** Which return today is. Six hours, so staying up past midnight isn't coming back the next day. Totals.java has the same rule. */
export function returns(k: Pick<Kept, "at" | "day">, now: number): Counted[] {
  const days = Math.round((Date.parse(day(now)) - Date.parse(k.day)) / DAY);
  if (days === 1 && now - k.at >= 6 * HOUR) return ["next_day"];
  return days >= 7 && days <= 13 ? ["week_later"] : [];
}

const counting = () => { const { adult, uncounted } = useGame.getState(); return inApp && adult && !uncounted && !!status().counts; };

async function add(what: Counted) {
  const k = read();
  if (!k || k === "before" || k.done.includes(what)) return;
  keep({ ...k, done: [...k.done, what] });
  const ok = await fetch(`${server.url}/rest/v1/rpc/app_count`, {
    method: "POST", credentials: "omit", headers: { apikey: server.key, "content-type": "application/json" },
    body: JSON.stringify({ what, platform: status().platform ?? "android", day: k.day }),
  }).then((r) => r.ok, () => false);
  if (ok) return;
  const now = read(); // no signal: try again next time
  if (now && now !== "before") keep({ ...now, done: now.done.filter((d) => d !== what) });
}

/** The app was opened, or come back to. */
export async function countOpen(now = Date.now()) {
  try {
    if (!counting()) return;
    let k = read();
    // Someone who already has Finiboos isn't new: they moved to a new phone, or had the app before it counted.
    if (!k) keep(k = useGame.getState().finis.length ? "before" : { at: now, day: day(now), done: [] });
    if (k === "before") return;
    if (now - k.at < 14 * DAY) await add("new");
    for (const what of returns(k, now)) await add(what);
  } catch { /* nowhere to keep it: they aren't counted */ }
}

/** The first spark, and the first time they sign in. */
export async function countOnce(what: "spark" | "signed_in", now = Date.now()) {
  try {
    const k = counting() ? read() : null;
    if (k && k !== "before" && now - k.at < 14 * DAY) await add(what);
  } catch { /* as above */ }
}

export function setCounted(on: boolean) {
  useGame.getState().set({ uncounted: !on }); // the widget reads this too
  try { keep("before"); } catch { /* nothing was kept anyway */ }
}
