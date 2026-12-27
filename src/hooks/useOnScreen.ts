import { useEffect, useRef, useState } from "react";

/** Nothing is drawn while the picture is scrolled away. */
export function useOnScreen() {
  const box = useRef<HTMLDivElement>(null), [on, setOn] = useState(true);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  return [box, on] as const;
}
