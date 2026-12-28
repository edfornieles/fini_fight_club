/** After a deploy, a tab opened earlier asks for page files that no longer
 *  exist. Reload to pick up the new version instead of showing an error.
 *  At most once a minute, so a real outage can't cause a reload loop.
 *  With no connection a reload would swap the whole site for the browser's own error page,
 *  so then we stay where we are and components/NoSignal says why. */
export const STALE =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|is not a valid JavaScript MIME type|Unable to preload CSS/i;

/** Can the site be reached right now? */
export async function reachable(get: typeof fetch = fetch): Promise<boolean> {
  try {
    await get(`/?up=${Date.now()}`, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(8000) });
    return true;
  } catch {
    return false;
  }
}

let missing = false;
const heard = new Set<() => void>();
/** Part of the site couldn't be fetched, and a reload can't mend it yet. */
export const partMissing = () => missing;
export function onPartMissing(f: () => void) { heard.add(f); return () => { heard.delete(f); }; }

/** On another page now. If something is missing there too, it says so itself. */
export function forgetMissing() {
  if (!missing) return;
  missing = false;
  heard.forEach((f) => f());
}

export async function reloadForNewVersion(): Promise<boolean> {
  const k = "fini-reloaded-for-update";
  let again = false;
  try { again = Date.now() - Number(sessionStorage.getItem(k) || 0) < 60_000; } catch { /* private mode: still reload */ }
  if (again || !(await reachable())) {
    missing = true;
    heard.forEach((f) => f());
    return false;
  }
  try { sessionStorage.setItem(k, String(Date.now())); } catch { /* private mode */ }
  location.reload();
  return true;
}
