/** Thank-you badge for original holders. Only decoration, so it is simply kept on this device. */
const KEY = "fini.founder";

export function isFounder(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
export function setFounder(yes: boolean) {
  try {
    if (yes) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* Storage blocked: the badge won't be remembered. */
  }
}
