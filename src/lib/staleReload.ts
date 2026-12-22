/** After a deploy, a tab opened earlier asks for page files that no longer
 *  exist. Reload once to pick up the new version instead of showing an error. */
export const STALE = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

export function reloadForNewVersion(): boolean {
  const k = "fini-reloaded-for-update";
  try {
    if (sessionStorage.getItem(k) === location.pathname) return false;
    sessionStorage.setItem(k, location.pathname);
  } catch {
    /* private mode: still reload once */
  }
  location.reload();
  return true;
}
