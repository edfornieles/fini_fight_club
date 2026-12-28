/** Daily totals for the owner: how many people are new, and how many of them come back (0049_visit_totals.sql).
 *
 *  Nobody is followed. This device remembers the day it first came and what it has already been counted for. The server only
 *  hears "add one to the people who first came on that day". It gets no account, code or page, so this deliberately doesn't
 *  use the shared Supabase client, which would send a signed-in player's token along.
 *  Told to people on /privacy, with a switch to turn it off. Keep the two in step.
 *
 *  main.tsx imports this first, before anything else saves to the device: that is how it knows someone was already here
 *  before counting began. They are never counted. */
const KEY = "fini.visits.v1";
const HOUR = 36e5, DAY = 864e5;

export type Counted = "new" | "spark" | "link" | "next_day" | "week_later";
type Kept = { /** When this device first came. */ at: number; /** That day, on this device's calendar. */ day: string; done: Counted[] };
/** "off": they asked not to be counted. "before": here before counting began. */
type Note = Kept | "off" | "before";

const day = (now: number) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

function read(): Note | null {
  const k = JSON.parse(localStorage.getItem(KEY) ?? "null");
  return k === "off" || k === "before" || (typeof k?.at === "number" && typeof k?.day === "string" && Array.isArray(k?.done)) ? k : null;
}
const keep = (n: Note) => localStorage.setItem(KEY, JSON.stringify(n));

/** Which returns today's visit is. Six hours, so staying up past midnight isn't coming back the next day. */
export function returns(k: Kept, now: number): Counted[] {
  const days = Math.round((Date.parse(day(now)) - Date.parse(k.day)) / DAY);
  if (days === 1 && now - k.at >= 6 * HOUR) return ["next_day"];
  return days >= 7 && days <= 13 ? ["week_later"] : [];
}

/** Only the real site, only real browsers, and never someone whose browser asks sites not to. */
const counting = () =>
  /^(www\.)?fini\.boo$/.test(location.hostname) && !navigator.webdriver
  && !(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl && navigator.doNotTrack !== "1";

async function add(what: Counted) {
  const k = read();
  if (!k || typeof k === "string" || k.done.includes(what)) return;
  keep({ ...k, done: [...k.done, what] }); // first, so a second tab doesn't count it too
  const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const ok = await fetch(`${url}/rest/v1/rpc/visit_count`, {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify({ what, first_day: k.day }),
  }).then((r) => r.ok, () => false);
  if (ok) return;
  const now = read(); // it didn't get there: try again on the next visit
  if (now && typeof now !== "string") keep({ ...now, done: now.done.filter((d) => d !== what) });
}

/** They opened the site, or came back to a tab they left open. */
export async function countVisit(now = Date.now()) {
  try {
    if (!counting()) return;
    let k = read();
    if (!k) keep(k = Object.keys(localStorage).some((name) => name.startsWith("fini")) ? "before" : { at: now, day: day(now), done: [] });
    if (typeof k === "string") return;
    if (now - k.at < 14 * DAY) await add("new");
    for (const what of returns(k, now)) await add(what);
  } catch { /* storage is blocked: they aren't counted */ }
}

/** The first spark they give, and the first link they send. */
export async function countOnce(what: "spark" | "link", now = Date.now()) {
  try {
    const k = counting() ? read() : null;
    if (k && typeof k !== "string" && now - k.at < 14 * DAY) await add(what);
  } catch { /* as above */ }
}

export const isCounted = () => { try { return counting() && read() !== "off"; } catch { return false; } };
/** Off wipes the day this device first came. On again never counts them as new: they aren't. */
export function setCounted(on: boolean) { try { keep(on ? "before" : "off"); } catch { /* nothing was kept anyway */ } }

if (typeof window !== "undefined") {
  void countVisit();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void countVisit(); });
}
