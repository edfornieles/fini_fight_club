import { useRef, type PointerEvent } from "react";

/** Swiping sideways with a finger steps through a row: 1 for the next, -1 for the one before. */
export function useSwipe(step: (by: 1 | -1) => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) => { from.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY }; },
    onPointerCancel: () => { from.current = null; },
    onPointerUp: (e: PointerEvent) => {
      if (!from.current) return;
      const dx = e.clientX - from.current.x, dy = e.clientY - from.current.y;
      from.current = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    },
  };
}
