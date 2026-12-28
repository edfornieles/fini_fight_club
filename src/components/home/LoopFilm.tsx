/** A silent looping film with a still beneath it, in a wide and a tall cut: `at`wide.mp4, `at`tall.webp and so on.
 *  The cut is chosen here. Left to <source media>, iPhones play the wide film on a phone, cropped and too big. */
import { useEffect, useRef, useState } from "react";
import { useNarrow } from "../../hooks/useNarrow";

export function LoopFilm({ at, alt, lazy, ahead = "0px" }: { at: string; alt: string; lazy?: boolean; ahead?: string }) {
  const src = `${at}${useNarrow() ? "tall" : "wide"}`;
  const film = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState("");
  // The still stays until the film really runs, so a phone that saves power never shows a play button.
  useEffect(() => {
    const v = film.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { rootMargin: ahead });
    seen.observe(v);
    return () => seen.disconnect();
  }, [src, ahead]);
  return (
    <>
      <img src={`${src}.webp`} loading={lazy ? "lazy" : undefined} alt={alt} />
      <video key={src} ref={film} src={`${src}.mp4`} className={playing === src ? "is-on" : undefined} onPlaying={() => setPlaying(src)} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
    </>
  );
}
