/** After a deploy, a tab opened earlier asks for page files that no longer
 *  exist. Reload to pick up the new version instead of showing an error.
 *  At most once a minute, so a real outage can't cause a reload loop. */
export const STALE =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|is not a valid JavaScript MIME type|Unable to preload CSS/i;

export function reloadForNewVersion(): boolean {
  const k = "fini-reloaded-for-update";
  try {
    const last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(k, String(Date.now()));
  } catch {
    /* private mode: still reload */
  }
  location.reload();
  return true;
}
