/**
 * visibilityPoll — an interval that pauses while the tab is hidden.
 *
 * Backgrounded tabs polling Supabase every few seconds is pure waste: nobody's
 * looking, but every open tab keeps hammering the DB (egress + Disk IO, the two
 * things that push a free/Pro project into the payment zone). This wrapper runs
 * `fn` on `intervalMs` while the tab is visible, stops when it's hidden, and
 * fires `fn` once immediately on becoming visible again so the view is fresh the
 * moment the user returns.
 *
 * Returns a stop() that clears the interval and detaches the listener.
 *
 * SSR/'no document' safe: falls back to a plain interval.
 */
export function visibilityPoll(fn: () => void, intervalMs: number, opts?: { runImmediately?: boolean }): () => void {
  const runImmediately = opts?.runImmediately ?? true;
  let timer: ReturnType<typeof setInterval> | null = null;

  const hasDoc = typeof document !== "undefined";
  const isVisible = () => !hasDoc || document.visibilityState === "visible";

  function startTimer() {
    if (timer) return;
    timer = setInterval(() => { if (isVisible()) fn(); }, intervalMs);
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function onVis() {
    if (isVisible()) {
      fn();          // refresh immediately on return — no waiting a full interval
      startTimer();
    } else {
      stopTimer();   // hidden → go quiet
    }
  }

  if (runImmediately && isVisible()) fn();
  if (isVisible()) startTimer();
  if (hasDoc) document.addEventListener("visibilitychange", onVis);

  return () => {
    stopTimer();
    if (hasDoc) document.removeEventListener("visibilitychange", onVis);
  };
}
