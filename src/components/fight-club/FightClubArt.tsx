/**
 * The Fight Club picture, gently alive. Takes the place of <img src="/fight-club.webp">: it fills its box the way
 * `object-fit: contain` does. The still picture shows until the moving one is ready, and stays for anyone who has
 * asked for less motion or whose browser can't draw it.
 */
import { useEffect, useRef, useState } from "react";
import { ROOM, fightClub } from "./draw";
import { LOOP, TALL, WIDE } from "./motion";

const over = `${((1 - ROOM) / 2) * 100}%`;
const fill = { position: "absolute", width: "100%", height: "100%", objectFit: "contain" } as const;

export default function FightClubArt({ alt = "" }: { alt?: string }) {
  const box = useRef<HTMLSpanElement>(null), canvas = useRef<HTMLCanvasElement | null>(null);
  const [alive, setAlive] = useState(false);

  useEffect(() => {
    const holder = box.current;
    if (!holder || typeof IntersectionObserver === "undefined") return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let art: ReturnType<typeof fightClub> = null, frame = 0, near = false, gone = false, asked = false;

    const size = () => {
      const c = canvas.current;
      if (!c) return;
      const scale = Math.min(holder.clientWidth / WIDE, holder.clientHeight / TALL) * ROOM * Math.min(devicePixelRatio || 1, 2);
      // The pieces are 900 wide, so more dots than this would add nothing.
      const k = Math.min(Math.max(scale, 0.05), 1.5);
      c.width = Math.round(WIDE * k); c.height = Math.round(TALL * k);
    };
    const tick = (now: number) => {
      art?.draw((now / 1000) % LOOP);
      frame = requestAnimationFrame(tick);
    };
    const decide = () => {
      cancelAnimationFrame(frame);
      if (gone) return;
      if (!near || calm.matches) { if (calm.matches) setAlive(false); return; }
      if (art) { setAlive(true); frame = requestAnimationFrame(tick); return; }
      if (asked) return;
      asked = true;
      const sheet = new Image();
      sheet.src = "/fight-club-pieces.webp";
      sheet.decode().then(() => {
        if (gone) return;
        // A fresh canvas each time, because a stopped one can't be drawn on again.
        const c = document.createElement("canvas");
        Object.assign(c.style, { position: "absolute", left: over, top: over, width: `${ROOM * 100}%`, height: `${ROOM * 100}%`, objectFit: "contain", pointerEvents: "none" });
        c.setAttribute("aria-hidden", "true");
        art = fightClub(c, sheet);
        if (!art) return;
        c.addEventListener("webglcontextlost", () => { art = null; cancelAnimationFrame(frame); setAlive(false); });
        canvas.current = c; size(); art.draw(0); holder.append(c);
        decide();
      }).catch(() => { /* The still picture stays. */ });
    };

    const seen = new IntersectionObserver(([e]) => { near = e.isIntersecting; decide(); }, { rootMargin: "120px" });
    const resized = new ResizeObserver(size);
    seen.observe(holder); resized.observe(holder); calm.addEventListener("change", decide);
    return () => {
      gone = true; cancelAnimationFrame(frame); seen.disconnect(); resized.disconnect(); calm.removeEventListener("change", decide);
      art?.stop(); canvas.current?.remove(); canvas.current = null;
    };
  }, []);

  useEffect(() => { if (canvas.current) canvas.current.style.visibility = alive ? "visible" : "hidden"; }, [alive]);

  return (
    <span ref={box} style={{ position: "relative", display: "block", width: "100%", height: "100%" }}>
      <img src="/fight-club.webp" alt={alt} loading="lazy" style={{ ...fill, left: 0, top: 0, opacity: alive ? 0 : 1 }} />
    </span>
  );
}
