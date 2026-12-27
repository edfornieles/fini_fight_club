import { useEffect, useState } from "react";

/** A phone, or a window that small. */
export function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 820px)").matches);
  useEffect(() => {
    const q = matchMedia("(max-width: 820px)"), on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}
