/** Somebody who has to log in on the way to a friend's game comes back through another page. This remembers where they were going. */
const KEY = "fini.invited";
/** The friend won't wait longer than this. */
const KEPT = 30 * 60_000;

export function invitedTo(hash: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ hash, at: Date.now() }));
  } catch {
    /* They can press the link again. */
  }
}
export function invitation(now = Date.now()): string | null {
  try {
    const { hash, at } = JSON.parse(localStorage.getItem(KEY)!);
    return typeof hash === "string" && hash.startsWith("#") && now - at < KEPT ? "/versus" + hash : null;
  } catch {
    return null;
  }
}
export function cameIn() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* It runs out by itself. */
  }
}
