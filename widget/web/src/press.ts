/**
 * Android turns a finger that stays down for half a second into a "long press", and then the button
 * never hears about it. Children press slowly, and a busy phone makes a quick tap look slow. So a
 * finger that goes down and comes up on the same button always presses it, once.
 */
export function pressSlowly(root: Document) {
  let held: HTMLButtonElement | null = null, x = 0, y = 0, heard = 0, late = false;
  const button = (e: Event) => (e.target as Element | null)?.closest?.("button") ?? null;
  root.addEventListener("contextmenu", (e) => { if (!(e.target as Element).closest?.("input")) e.preventDefault(); });
  root.addEventListener("pointerdown", (e) => { late = false; held = e.pointerType === "touch" ? button(e) : null; x = e.clientX; y = e.clientY; }, true);
  root.addEventListener("pointercancel", () => { held = null; }, true);
  root.addEventListener("click", (e) => {
    // The phone's own click, arriving after we had already pressed the button for it.
    if (e.isTrusted && e.detail > 0 && late) { e.stopPropagation(); e.preventDefault(); late = false; return; }
    heard = performance.now();
  }, true);
  root.addEventListener("pointerup", (e) => {
    const b = held, up = performance.now();
    held = null;
    if (!b || button(e) !== b || Math.hypot(e.clientX - x, e.clientY - y) > 12) return;
    setTimeout(() => {
      if (heard >= up || !b.isConnected || b.disabled) return;
      late = true;
      b.click();
    }, 120);
  }, true);
}
